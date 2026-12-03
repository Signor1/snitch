// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// @title Snitch player profiles
/// @notice The player's save, owned by their wallet: boss name, crew name, look, and practice-table
///         progress (stars per chapter and the clue files found). Sign in on another device with the
///         same passkey and the game reads it back from here.
///         Everything in a profile is public. Progress only ever goes up: a save can add a star or a
///         clue, never take one away, so a stale device can't wipe a newer save.
///         Practice stars are self-reported: the proven, encrypted results stay in `Snitch`.
///         This project is not audited, endorsed or operated by Zama. Use at your own risk.
contract SnitchProfile {
    struct Profile {
        string boss;
        string crew;
        uint8 look;
        uint8 tag;
        /// @dev 2 bits per chapter, chapter 0 in the lowest bits (0-3 stars).
        uint32 stars;
        /// @dev One bit per clue file: bit (chapter * 8 + job).
        uint128 clues;
        uint64 updated;
    }

    uint8 public constant LOOKS = 4;
    uint8 public constant TAGS = 4;
    uint8 public constant CHAPTERS = 16;
    /// @notice Names are 2 to 64 bytes of UTF-8: the game allows 16 characters, and a letter can take 4 bytes.
    uint8 public constant MIN_NAME = 2;
    uint8 public constant MAX_NAME = 64;

    mapping(address player => Profile profile) internal _profiles;

    event ProfileSaved(address indexed player, string boss, string crew, uint8 look, uint8 tag);
    event ProgressSaved(address indexed player, uint32 stars, uint128 clues);

    error BadName();
    error BadLook();

    /// @notice Sets the player's names and look.
    function save(string calldata boss, string calldata crew, uint8 look, uint8 tag) external {
        _saveIdentity(boss, crew, look, tag);
    }

    /// @notice Adds stars and clues to the player's progress. Never lowers anything.
    function saveProgress(uint32 stars, uint128 clues) external {
        _saveProgress(stars, clues);
    }

    /// @notice Both at once: what a device sends the first time it signs in.
    function saveAll(string calldata boss, string calldata crew, uint8 look, uint8 tag, uint32 stars, uint128 clues) external {
        _saveIdentity(boss, crew, look, tag);
        _saveProgress(stars, clues);
    }

    function profileOf(address player) external view returns (Profile memory) {
        return _profiles[player];
    }

    /// @notice Stars for one chapter (0-3).
    function starsOf(address player, uint8 chapter) external view returns (uint8) {
        if (chapter >= CHAPTERS) return 0;
        return uint8((_profiles[player].stars >> (2 * chapter)) & 3);
    }

    function _saveIdentity(string calldata boss, string calldata crew, uint8 look, uint8 tag) internal {
        if (!_okName(boss) || !_okName(crew)) revert BadName();
        if (look >= LOOKS || tag >= TAGS) revert BadLook();
        Profile storage p = _profiles[msg.sender];
        p.boss = boss;
        p.crew = crew;
        p.look = look;
        p.tag = tag;
        p.updated = uint64(block.timestamp);
        emit ProfileSaved(msg.sender, boss, crew, look, tag);
    }

    function _saveProgress(uint32 stars, uint128 clues) internal {
        Profile storage p = _profiles[msg.sender];
        uint32 merged = p.stars;
        for (uint8 c = 0; c < CHAPTERS; c++) {
            uint32 shift = 2 * uint32(c);
            uint32 had = (merged >> shift) & 3;
            uint32 got = (stars >> shift) & 3;
            if (got > had) merged = (merged & ~(uint32(3) << shift)) | (got << shift);
        }
        p.stars = merged;
        p.clues |= clues;
        p.updated = uint64(block.timestamp);
        emit ProgressSaved(msg.sender, merged, p.clues);
    }

    function _okName(string calldata s) internal pure returns (bool) {
        uint256 n = bytes(s).length;
        return n >= MIN_NAME && n <= MAX_NAME;
    }
}
