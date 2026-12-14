# SNITCH

You run a crew of thieves. One of them is feeding the police. You don't know who, and neither does anyone else: the informant is picked inside a smart contract with encrypted randomness and stays encrypted until you walk away.

- **Play: https://snitch-bne.pages.dev** (phone or desktop). No wallet, no ETH, no faucet: a passkey is the account and every on-chain move is gas-sponsored.
- **Check a real run: https://snitch-bne.pages.dev/verify**. Your browser re-proves a settled game from Sepolia, no wallet needed.
- **Contracts:** Ethereum Sepolia, all verified on Etherscan ([list](#contracts-sepolia-verified)).
- **Video (2:51):** https://x.com/OneSignor/status/2132524610549923979

Built on Zama's FHEVM for the Zama Developer Program, Mainnet Season 5 (Confidential Gaming).

> This project is not audited, endorsed or operated by Zama. Use at your own risk.

## Why it needs FHE

On a transparent chain this game cannot exist: anyone could read the snitch out of the contract's storage and accuse correctly every time. On a server, whoever runs it could peek. Here the contract plays the whole game on values it cannot read.

| Secret | Who can read it | If it were public |
|---|---|---|
| Which crew member is the snitch (`FHE.randEuint16` at `start`) | Nobody, until you walk away; then everyone, with a KMS proof | Read it, accuse, double the bag. No game |
| Whether the police were waiting on a job, your bag and your heat | Only you (`FHE.allow` to your address) | Anyone could replay your deductions, and the snitch's tip pattern would give them away |
| What a tail, a rumour or the wiretap found | Only you | Every clue would be shared: the deduction is the game |
| A friend's role in a room | Only that friend | The snitch is known before the first job |
| A friend's sealed "talk / stay quiet" | Nobody. The contract only keeps `isSnitch AND talk` | Everyone sees who tried to tip the police |
| Your balance when you buy in or buy a pass | Only you. Everyone else learns "paid in full: yes/no" | Your wallet is on show to the table |

No `require`, `revert` or event depends on an encrypted value, so even a failed transaction can't leak a role.

## Fairness

- **Randomness is on-chain.** The snitch, the second snitch, the skimmer, the outside man and every job's luck come from `FHE.randEuint*` inside the transaction. Nobody, including the deployer, chooses or sees them. Statistical tests check the draws (`test/snitch/snitch.ts`: "the snitch is spread", "the rung sets the bad-luck rate").
- **Results are proven.** A value only becomes public through `makePubliclyDecryptable`, and `settle` accepts it back only with Zama's KMS proof, checked against the stored handles in a fixed order. Forged values, a swapped order, a subset, another run's proof and an empty proof are all rejected (tested), and a run settles once.
- **Anyone can settle, and nobody can stall.** `settle` is permissionless: any relayer can post the proof, and nobody can post a different result. A room whose host goes 30 minutes without a move can be ended by anyone (`HOST_TIMEOUT`); the reveal and the pot then work as usual. Buy-ins come back in full if a room isn't settled within three days.
- **Anyone can check.** The [proof page](#check-it-yourself) re-runs the checks in your browser, including Zama's `KMSVerifier` signature check.
- **Re-rolls are public.** Restarting a run draws a new snitch; the contract counts every run started, and the record shows runs dropped without settling.

## Check it yourself

Every settled run has a proof page: `/verify/<player>/<run>` (or `/verify` for the latest run on Sepolia, and **Check it yourself** on every on-chain ending and on the record). It needs no wallet, and it trusts nothing but Sepolia. The browser:

1. finds the run's `Started` event: the snitch was drawn by `FHE.randEuint16` inside `start`;
2. checks every move of the run sits between that draw and the reveal, so the secret was sealed while you played;
3. reads the handles the `WalkedAway` event made public, and only those;
4. asks Zama's relayer to decrypt them again, then calls Zama's `KMSVerifier` (`verifyDecryptionEIP712KMSSignatures`) to check the key holders' signatures on the result;
5. compares the fresh values with the `Settled` record.

A proof with a single changed byte is rejected at step 4 (checked against a real Sepolia run). Code: `app/src/chain/verify.ts`, tests in `verify.test.ts`.

## The story

Ten years ago your partner, Ash, went down in a police raid at the harbour. Someone in the crew had talked. You never found out who, so you left Port Solace.

Now you're back, building a new crew one small job at a time. On the first night a text arrives from a number you don't know, signed Echo: *"One of them is mine."*

Detective Inspector Hale runs the informants. She's Ash's sister, and she thinks you were the one who sold him out. Echo keeps texting after every job, and knows things only the crew should know. Perfect jobs turn up evidence files; pin enough of them to the board and you'll find out who Echo is. There are three endings.

## How to play

Each chapter is a run of jobs. Every job has five steps:

1. **Scout.** Case the place, buy the plans, or pay off a cop.
2. **Plan.** Fill every seat. A driver drives, a safecracker cracks; the right person in the right seat pays more.
3. **The job.** Make the calls when the radio crackles, then do the hands-on part yourself: turn the dial, smash the cases, sweep the table, punch the vault code.
4. **Get out.** If the police were waiting, pick a way out. A bad route costs you someone for a night.
5. **Find the snitch.** Police on a job point at whoever was on it. A rumour after each job, tails and a wiretap tell you more. Accuse the right person and the bag doubles; accuse the wrong one and the heat goes up.

Three heat and the police take everything. Walk away whenever you like: that ends the run and reveals the snitch. Stars come from the bag you carried out.

Difficulties: **Street**, **Made** (x2 payout) and **Kingpin** (x3).

## Chapters

| | Chapter | Crew | Jobs | What changes |
|---|---|---|---|---|
| P | The Harbour | 4 | 3 | Ten years ago. The night Ash went down |
| 1 | The Corner | 5 | 6 | Roles: the right skill in the right seat pays more |
| 2 | Uptown | 6 | 7 | The wiretap: pick two people, learn for certain if the snitch is one of them |
| 3 | The Docks | 6 | 7 | A skimmer: half the take goes missing when they're on a job |
| 4 | Two Wires | 7 | 7 | Two snitches. Catch one and the other keeps talking |
| 5 | The Turn | 7 | 7 | Too slow, and the snitch recruits someone else at job 4 |
| 6 | Blood Money | 7 | 7 | Loyalty: wrong calls cost trust, and the crew votes before the last job |
| 7 | Ash | 8 | 8 | Maybe nobody at the table is the snitch. Knowing when not to accuse is the test |
| 8 | Solace | 8 | 8 | One heist in eight parts. Police on the last part is a raid |

Every chapter rule above is enforced by the contract, not the client.

Other modes: **Daily job** (practice only: the same table and snitch for everyone that day, from a seed anyone can compute), **Endless night** (twenty jobs, each bigger than the last), and **rooms**, where friends join from their own phones and one of them might be the snitch.

## Cost and speed

Every transaction stays well under the FHEVM limits: the heaviest (`runJob` at Chapter 5's recruit job) uses 3.4M of the 20M HCU budget. Full table per action in [`contracts/MEASUREMENTS.md`](contracts/MEASUREMENTS.md).

| Move | FHE work | HCU |
|---|---|---|
| `start` | draw the snitch (and skimmer, second snitch) | 0.73M–1.82M |
| `runJob` | tip check, bad luck, bag and heat | 0.56M–3.44M |
| `walkAway` | payout, then five values made public | 0.11M–0.37M |
| `settle` | none: KMS signature check | 0 |

Measured on Sepolia with a fresh gasless wallet: `start` goes out while the chapter intro plays; a job's encrypted result comes back while the job film runs; cashing out (walk away, public decryption, settle) takes about 35 s; the proof check takes about 4 s.

## Standards and EIPs

| Standard | Used for |
|---|---|
| **ERC-7984** (confidential fungible token) | The money. Zama's `cUSDTMock` on Sepolia: balances and transfers are encrypted |
| **ERC-721** | The Boss Pass (`SnitchPass`). One per player per season, soulbound |
| **ERC-1155** | Cosmetics (`SnitchWardrobe`). Earned with on-chain stars, tradable |
| **ERC-20** | Only the test USDT that `cUSDTMock` wraps. We don't issue an ERC-20 |
| **EIP-7702** | Turns the player's plain address into a smart account without changing the address |
| **ERC-4337** (EntryPoint v0.8) | Moves go out as user operations, so a paymaster can pay the gas |
| **EIP-712** | The signed permit that lets a player decrypt their own results |
| **EIP-1193** | "Use my wallet": MetaMask or any injected browser wallet |
| **ERC-165** | Interface checks on the token contracts |

## Accounts and gas

Players don't need a wallet, ETH, a password or a seed phrase.

1. **Account.** The account is a passkey (Face ID, fingerprint or screen lock). The WebAuthn PRF extension returns the same secret every time the same passkey is used, and the wallet key is derived from it, so the same wallet comes back on every device the passkey syncs to (Apple, Google, a password manager). The key is cached in local storage; losing it loses nothing. Browsers without passkey PRF fall back to a key kept on the device, which can be exported or later protected with a passkey.
2. **EIP-7702.** The first move carries a signed authorization that delegates the address to a SimpleAccount. The address doesn't change, so `msg.sender` is still the player and Zama's ACL and private decryption work as normal.
3. **ERC-4337.** Each move is a user operation sent to Pimlico's bundler; Pimlico's paymaster pays the gas.
4. **Secret key.** The browser never sees the Pimlico key. It calls `/api/pimlico` on our own site, a Cloudflare Pages Function that adds the key. It only forwards operations from an account delegated to the stock SimpleAccount (checked against the 7702 authorization or the live on-chain code), calling our contracts with no ETH attached and gas within set caps (`app/server/pimlico.ts`, tested in `pimlico.test.ts`).
5. **Decryption.** The same browser key signs the EIP-712 permit for Zama's relayer, so results appear without a pop-up.

Players who prefer their own wallet can connect it; they approve each move and pay their own gas.

**The save.** `SnitchProfile` is the player's save, owned by their wallet: boss name, crew name, look, practice stars and the clue files found. The game writes it a few seconds after something changes (gasless, like every move) and reads it back when the player signs in on a new device. Progress only ever goes up, so an old device can't wipe a newer save. Everything in it is public; the secret game state stays encrypted in `Snitch`. Device settings (volume, quality, text size) stay on the device.

## Playing with friends

The host opens a room and shares its link; friends open it on their own phones and take a seat. The host runs the table and doesn't sit; empty seats are played by the computer. Seats per chapter: prologue 4, chapter 1 has 5, chapters 2-3 have 6, chapters 4-6 have 7, chapters 7-8 have 8. So up to **8 friends plus the host**.

- **On-chain rooms** (`SnitchRooms`): roles and sealed words are encrypted; nobody, including the host, can read another player's role.
- **Practice rooms** go through a small relay (`relay/`, a Cloudflare Worker with one Durable Object per room). The relay sends a player's role only to that player and a sealed word only to the host, but in practice rooms the host's browser holds the secrets in the clear.

## Architecture

```
 browser                                        Ethereum Sepolia
 ┌──────────────────────────────┐               ┌───────────────────────────────┐
 │ routes / hud  (React)        │               │ Snitch        solo game       │
 │      │ read state            │               │ SnitchRooms   multiplayer     │
 │ store (zustand)              │   user ops    │ SnitchPass    ERC-721         │
 │      │ calls                 │ ────────────▶ │ SnitchWardrobe ERC-1155       │
 │ actions ──▶ TableEngine      │  /api/pimlico │ SnitchPots    room buy-ins    │
 │             ├ practice table │  (CF Function)│ cUSDTMock     ERC-7984        │
 │             ├ chain table    │               └───────────────┬───────────────┘
 │             └ room table     │ ◀──── decrypt (EIP-712) ──── Zama relayer / KMS
 │ world (three.js)             │
 └──────────────────────────────┘
```

- **One interface for the rules.** Everything that touches the table goes through `TableEngine` (`start`, `runJob`, `tail`, `wiretap`, `accuse`, `walkAway`). There are three implementations: a practice table in the browser, the solo table on `Snitch`, and the room table on `SnitchRooms`. The game, the HUD and the 3D scenes don't know which one they're on.
- **Layers.** Screens arrange HUD pieces; HUD pieces read the store; the store calls actions; actions talk only to the engine. The 3D world reads the store and never writes to it.
- **The contract is the source of truth.** The client works out the public plan (risk and take share) and the contract checks it. Hidden state lives only on-chain. After a reload the game rebuilds the run from the contract, plus a small local save for things the chain doesn't need (clues, crew mood).
- **Static site.** No game server. The only server code is the Pimlico proxy and a link-preview rewrite for room invites.

Repo layout:

```
contracts/contracts/    Snitch (solo), SnitchRooms (friends), SnitchPots (buy-ins), SnitchPass, SnitchWardrobe, SnitchProfile
contracts/test/snitch/  63 tests on the FHEVM mock, every transaction checked against the HCU limits
contracts/chapters.json chapters 4-8, exported from the app so both sides play the same numbers
app/src/game/           the rules, chapters, the practice table, the suspicion meter (no UI imports, unit tested)
app/src/chain/          the Sepolia tables, sending, decryption, the shop, the proof check (verify.ts)
app/src/hud/            one component per step of a job; ProofCheck
app/src/shell/          boot, menus, pause, error guard, page titles
app/src/rooms/          rooms between phones, the pot panel
app/src/story/          scenes and evidence files
app/src/world/          the 3D city and the job sets (reads the store, never writes it)
app/server/             the gas proxy rules (pimlico.ts, tested)
app/functions/          Cloudflare Pages Functions: the gas proxy, room-invite link previews
relay/                  the practice-room relay (Cloudflare Worker + Durable Objects)
SPEC.md                 the rules, line by line
STORY.md                the full script
docs/                   design notes from development
```

## Principles we followed

- **Nothing secret in the clear, anywhere.** No `require`, `revert` or event depends on an encrypted value, so a failed transaction can't leak a role. Every handle gets explicit ACL grants.
- **Privacy by default, reveal on purpose.** A value becomes public only through `makePubliclyDecryptable`, and the contract only accepts it back with a KMS proof (`checkSignatures` against stored handles, in a fixed order).
- **One source of truth.** The contract decides; the client explains. Chapter tables are exported from one file to the other and a test fails if they drift.
- **Small, single-purpose pieces.** One handler per player action, one HUD component per job, one engine interface for every table.
- **Test the rules, not the pixels.** 63 contract tests (with HCU limits) and 71 app tests cover every chapter rule, task type, payment path and the gas proxy.
- **Fail softly.** Every chain call has a timeout, a retry where it's safe, and a plain message when it fails. Moves are idempotent, so retrying never double-sends, and a sponsored move only counts if its user operation succeeded, not just the bundle around it.

## Known limits

Honest edges of the current contracts, found in review. None of them reveals an encrypted value.

- **Room pots** (v2): a buy-in belongs to whoever paid it and only counts while they hold their seat. Payers can take it back in full before the room starts, after leaving, or if the room isn't settled within three days, so no host can lock anyone's money.
- **Scores are best-of.** Starting a chapter again replaces an unfinished run, and the record keeps your best settled result. You still never see the snitch: a restart just draws a new one.
- **One person, one seat.** A host could sit a second wallet at their own table. Roles are private per address, not per person.
- **The save is public.** `SnitchProfile` (names, looks, practice stars) is self-reported and readable by anyone; the game's secrets live only in `Snitch`.

## Contracts (Sepolia, verified)

| Contract | Address |
|---|---|
| Snitch | [`0x783b0Fffe2162E7d558963A0DEB8526de4fDB5A0`](https://sepolia.etherscan.io/address/0x783b0Fffe2162E7d558963A0DEB8526de4fDB5A0#code) |
| SnitchRooms | [`0x42afc1023014bA47c97f2CF28E2eee156BeaE3EB`](https://sepolia.etherscan.io/address/0x42afc1023014bA47c97f2CF28E2eee156BeaE3EB#code) |
| SnitchPass | [`0x6970c6E0806F54FfF0b80dBfF63914E67f2c18e3`](https://sepolia.etherscan.io/address/0x6970c6E0806F54FfF0b80dBfF63914E67f2c18e3#code) |
| SnitchWardrobe | [`0x9E6a9e46Af57a8ae46DdbaFd1779F040cF9c914a`](https://sepolia.etherscan.io/address/0x9E6a9e46Af57a8ae46DdbaFd1779F040cF9c914a#code) |
| SnitchPots | [`0x34bC1a2dF9ADfcdc68a55F298D215D4D1DeBaA88`](https://sepolia.etherscan.io/address/0x34bC1a2dF9ADfcdc68a55F298D215D4D1DeBaA88#code) |
| SnitchProfile | [`0xaAb095021a4644fA81096ceAd26ED484aD855B24`](https://sepolia.etherscan.io/address/0xaAb095021a4644fA81096ceAd26ED484aD855B24#code) |
| cUSDTMock (Zama) | [`0x4E7B06D78965594eB5EF5414c357ca21E1554491`](https://sepolia.etherscan.io/address/0x4E7B06D78965594eB5EF5414c357ca21E1554491) |

How a confidential payment works: ERC-7984 transfers don't revert when you're short, they move an encrypted zero. So the shop pulls the price with `confidentialTransferFrom`, compares what arrived with the price (`FHE.eq`) and makes only that one bit public. The pass is minted once the KMS proof for that bit checks out. Room pots work the same way, and the winners split the pot minus 5%.

## Stack

Solidity 0.8.27, `@fhevm/solidity` 0.11, OpenZeppelin Contracts 5 and Confidential Contracts 0.5, Hardhat. React 19, Vite, three.js with react-three-fiber, Tailwind, zustand. viem 2, `@zama-fhe/sdk` 3.8, permissionless 0.5. Cloudflare Pages.

## Run it

```bash
cd contracts && npm ci && npm run test:snitch    # 63 contract tests
cd app && pnpm install && pnpm test && pnpm dev  # 71 app tests, then the game on localhost
```

For gasless play locally, copy `app/.env.example` to `app/.env.local` and add the Pimlico key (never committed):

```
PIMLICO_API_KEY=...
```

Deploy the site to Cloudflare Pages:

```bash
cd app
pnpm build
npx wrangler pages secret put PIMLICO_API_KEY --project-name snitch
npx wrangler pages deploy dist --project-name snitch
```

Contracts (testnet only):

```bash
cd contracts
npx hardhat vars set PRIVATE_KEY
npx hardhat vars set SEPOLIA_RPC_URL
npx hardhat vars set ETHERSCAN_API_KEY
npx hardhat deploy --network sepolia
cp abi/*.json ../app/src/chain/abi/
```

## Credits

Characters and animations from Quaternius (CC0), simplified and compressed for the web (about 650 KB in all). The city, rooms and vehicles are low-poly shapes built in code, so there are no textures to download. Music and sound are generated in the browser. Full list in `CREDITS.md`.
