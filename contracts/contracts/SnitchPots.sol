// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {SnitchRooms} from "./SnitchRooms.sol";

// solhint-disable gas-struct-packing

/// @title Snitch Pots
/// @notice Room buy-ins in a confidential dollar (ERC-7984). Paying winners split the pot minus a 5% rake.
///         A buy-in belongs to whoever paid it: it only counts while they still hold their seat, and it can
///         always come back to them in full if they leave, if the room hasn't started, or if the room isn't
///         settled within `TIMEOUT` of the pot opening.
///         This project is not audited, endorsed or operated by Zama. Use at your own risk.
contract SnitchPots is ZamaEthereumConfig, ReentrancyGuard {
    struct Pot {
        uint64 buyIn;
        uint16 paidMask; // bit 15 is the host
        uint16 pendingMask; // paid, waiting for `confirm`
        uint16 claimedMask;
        bool raked;
        uint64 openedAt;
    }

    uint8 public constant HOST = 15; // host's bit in the masks; seats 15+ can't pay
    uint16 public constant RAKE_BPS = 500;
    /// @notice A room not settled this long after its pot opened can't hold anyone's money.
    uint64 public constant TIMEOUT = 3 days;

    SnitchRooms public immutable rooms;
    IERC7984 public immutable token;
    address public treasury;

    mapping(uint256 room => Pot pot) public pots;
    mapping(uint256 room => mapping(uint8 slot => ebool ok)) internal _paid;
    /// @notice Who paid each slot's buy-in.
    mapping(uint256 room => mapping(uint8 slot => address who)) public payerOf;

    event PotOpened(uint256 indexed room, uint64 buyIn);
    event Paid(uint256 indexed room, uint8 slot, address indexed payer, bytes32 ok);
    event Confirmed(uint256 indexed room, uint8 slot, bool ok);
    event Claimed(uint256 indexed room, uint8 slot, address indexed to, uint64 amount);
    event Raked(uint256 indexed room, uint64 amount);
    event Refunded(uint256 indexed room, uint8 slot, address indexed to, uint64 amount);

    error NotHost();
    error NoPot();
    error PotExists();
    error WrongStage();
    error NotAtTable();
    error AlreadyPaid();
    error NoPayment();
    error NothingToClaim();
    error BadBuyIn();
    error PaymentsPending();
    error NoRefund();

    constructor(SnitchRooms rooms_, IERC7984 token_, address treasury_) {
        rooms = rooms_;
        token = token_;
        treasury = treasury_;
    }

    /// @notice Host only, before the room starts. `buyIn` in token base units.
    function open(uint256 id, uint64 buyIn) external {
        SnitchRooms.RoomView memory r = rooms.roomOf(id);
        if (msg.sender != r.host) revert NotHost();
        if (r.stage != SnitchRooms.Stage.Open) revert WrongStage();
        if (pots[id].buyIn != 0) revert PotExists();
        if (buyIn == 0) revert BadBuyIn();
        pots[id].buyIn = buyIn;
        pots[id].openedAt = uint64(block.timestamp);
        emit PotOpened(id, buyIn);
    }

    /// @notice Host or a seated player, before the room starts. Needs this contract as operator.
    function pay(uint256 id) external nonReentrant {
        Pot storage p = pots[id];
        if (p.buyIn == 0) revert NoPot();
        SnitchRooms.RoomView memory r = rooms.roomOf(id);
        if (r.stage != SnitchRooms.Stage.Open) revert WrongStage();
        uint8 slot = _slot(id, r, msg.sender);
        uint16 bit = uint16(1) << slot;
        if ((p.paidMask | p.pendingMask) & bit != 0 && payerOf[id][slot] == msg.sender) revert AlreadyPaid();
        if (p.pendingMask & bit != 0) revert PaymentsPending();
        // the seat changed hands: the last payer gets their buy-in back, then this one pays
        if (p.paidMask & bit != 0) _refund(id, p, slot);
        payerOf[id][slot] = msg.sender;

        euint64 want = FHE.asEuint64(p.buyIn);
        FHE.allowTransient(want, address(token));
        // a short payer moves an encrypted zero instead of reverting
        euint64 moved = token.confidentialTransferFrom(msg.sender, address(this), want);
        ebool ok = FHE.eq(moved, want);
        FHE.allowThis(ok);
        FHE.makePubliclyDecryptable(ok);
        _paid[id][slot] = ok;
        p.pendingMask |= bit;
        emit Paid(id, slot, msg.sender, FHE.toBytes32(ok));
    }

    /// @notice Anyone may relay.
    /// @param clears abi.encode(bool ok)
    function confirm(uint256 id, uint8 slot, bytes calldata clears, bytes calldata proof) external {
        Pot storage p = pots[id];
        uint16 bit = uint16(1) << slot;
        if (slot > HOST || p.pendingMask & bit == 0) revert NoPayment();
        bytes32[] memory hs = new bytes32[](1);
        hs[0] = FHE.toBytes32(_paid[id][slot]);
        FHE.checkSignatures(hs, clears, proof);
        bool ok = abi.decode(clears, (bool));
        p.pendingMask &= ~bit;
        if (ok) p.paidMask |= bit;
        emit Confirmed(id, slot, ok);
    }

    /// @notice If no winner paid, every payer gets their buy-in back minus the rake.
    function claim(uint256 id) external nonReentrant {
        Pot storage p = pots[id];
        if (p.buyIn == 0) revert NoPot();
        SnitchRooms.RoomView memory r = rooms.roomOf(id);
        if (r.stage != SnitchRooms.Stage.Settled) revert WrongStage();
        // all payments confirmed first, so shares can't change after a claim
        if (p.pendingMask != 0) revert PaymentsPending();
        uint8 slot = _slot(id, r, msg.sender);
        uint16 bit = uint16(1) << slot;
        (uint64 share, uint16 takers) = _share(id, r, p);
        if (payerOf[id][slot] != msg.sender || takers & bit == 0 || p.claimedMask & bit != 0 || share == 0) revert NothingToClaim();
        p.claimedMask |= bit;
        if (!p.raked) {
            p.raked = true;
            uint64 rake = _rake(_held(id, r, p), p.buyIn);
            if (rake != 0) _send(treasury, rake);
            emit Raked(id, rake);
        }
        _send(msg.sender, share);
        emit Claimed(id, slot, msg.sender, share);
    }

    /// @notice Takes a buy-in back in full: before the room starts, after leaving the seat it paid for, or once
    ///         the room has gone `TIMEOUT` without settling.
    function refund(uint256 id) external nonReentrant {
        Pot storage p = pots[id];
        if (p.buyIn == 0) revert NoPot();
        (bool can, uint8 slot) = _refundable(id, p, msg.sender);
        if (!can) revert NoRefund();
        _refund(id, p, slot);
    }

    /// @notice Whether `who` can take a buy-in back now, and from which slot.
    function refundable(uint256 id, address who) external view returns (bool can, uint8 slot) {
        Pot storage p = pots[id];
        if (p.buyIn == 0) return (false, 0);
        return _refundable(id, p, who);
    }

    /// @notice `takers` is a slot mask. Zeros until settled.
    function shareOf(uint256 id) external view returns (uint64 share, uint16 takers) {
        SnitchRooms.RoomView memory r = rooms.roomOf(id);
        if (r.stage != SnitchRooms.Stage.Settled) return (0, 0);
        return _share(id, r, pots[id]);
    }

    function paidOk(uint256 id, uint8 slot) external view returns (bytes32) {
        return FHE.toBytes32(_paid[id][slot]);
    }

    function _slot(uint256 id, SnitchRooms.RoomView memory r, address who) internal view returns (uint8) {
        if (who == r.host) return HOST;
        (bool seated, uint8 seat) = rooms.seatOf(id, who);
        if (!seated || seat >= HOST) revert NotAtTable();
        return seat;
    }

    /// @dev Paid slots still held by the person who paid them: only these are in the pot.
    function _held(uint256 id, SnitchRooms.RoomView memory r, Pot storage p) internal view returns (uint16 held) {
        for (uint8 i = 0; i <= HOST; i++) {
            uint16 bit = uint16(1) << i;
            if (p.paidMask & bit == 0) continue;
            address holder = i == HOST ? r.host : (i < r.crew ? r.seats[i] : address(0));
            if (holder != address(0) && holder == payerOf[id][i]) held |= bit;
        }
    }

    function _refundable(uint256 id, Pot storage p, address who) internal view returns (bool, uint8) {
        SnitchRooms.RoomView memory r = rooms.roomOf(id);
        uint16 held = _held(id, r, p);
        bool timedOut = r.stage != SnitchRooms.Stage.Settled && block.timestamp > p.openedAt + TIMEOUT;
        for (uint8 i = 0; i <= HOST; i++) {
            uint16 bit = uint16(1) << i;
            if (p.paidMask & bit == 0 || p.claimedMask & bit != 0 || payerOf[id][i] != who) continue;
            if (r.stage == SnitchRooms.Stage.Open || held & bit == 0 || timedOut) return (true, i);
        }
        return (false, 0);
    }

    function _refund(uint256 id, Pot storage p, uint8 slot) internal {
        uint16 bit = uint16(1) << slot;
        address to = payerOf[id][slot];
        p.paidMask &= ~bit;
        delete payerOf[id][slot];
        _send(to, p.buyIn);
        emit Refunded(id, slot, to, p.buyIn);
    }

    function _pool(uint16 held, uint64 buyIn) internal pure returns (uint256) {
        return uint256(buyIn) * _popcount(held);
    }

    function _rake(uint16 held, uint64 buyIn) internal pure returns (uint64) {
        return uint64((_pool(held, buyIn) * RAKE_BPS) / 10_000);
    }

    function _share(uint256 id, SnitchRooms.RoomView memory r, Pot storage p) internal view returns (uint64, uint16) {
        SnitchRooms.Result memory res = rooms.resultOf(id);
        uint16 winners;
        if (res.snitchWon) {
            if (res.snitch < r.crew && r.seats[res.snitch] != address(0)) winners = uint16(1) << res.snitch;
        } else {
            winners = uint16(1) << HOST;
            for (uint8 i = 0; i < r.crew && i < HOST; i++)
                if (r.seats[i] != address(0) && i != res.snitch) winners |= uint16(1) << i;
        }
        uint16 held = _held(id, r, p);
        uint16 takers = winners & held;
        if (takers == 0) takers = held; // nobody who won paid: the payers get it back, minus the rake
        uint8 n = _popcount(takers);
        if (n == 0) return (0, 0);
        return (uint64((_pool(held, p.buyIn) - _rake(held, p.buyIn)) / n), takers);
    }

    function _send(address to, uint64 amount) internal {
        euint64 a = FHE.asEuint64(amount);
        FHE.allowTransient(a, address(token));
        token.confidentialTransfer(to, a);
    }

    function _popcount(uint16 x) internal pure returns (uint8 c) {
        while (x != 0) {
            x &= x - 1;
            c++;
        }
    }
}
