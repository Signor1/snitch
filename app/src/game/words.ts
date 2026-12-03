// The words the player reads. One place, so every screen says the same thing.
// Store fields, contract calls and tests keep their old names (heat, bag, tail...): only the copy changes.

export const W = {
  heat: "Wanted",
  heatMax: "Busted",
  bag: "Loot",
  tail: "Follow",
  tails: "Follows",
  rumour: "Street talk",
  wiretap: "Phone tap",
  accuse: "Call out",
  walk: "Cash out",
  risk: "Risk",
  skimmer: "Pickpocket",
  lifted: "Locked up",
  files: "Clues",
  file: "Clue",
  scout: "Prep",
  snitch: "Snitch",
  boss: "Boss job",
} as const;

export const DIFFICULTY_PLAIN = ["Easy", "Normal", "Hard"] as const;

/** "Wanted 2/3" */
export const wanted = (heat: number, max = 3) => `${W.heat} ${Math.min(heat, max)}/${max}`;

// Who can see what. Practice runs never touch the chain, so they say so instead of promising a contract.
export function privacy(onChain: boolean) {
  if (!onChain)
    return {
      snitch: "🔒 Practice table: the snitch is picked in your browser and kept hidden until you cash out. Play on-chain for the sealed, provable version.",
      results: "🔒 Practice table: everything stays on this device.",
      clues: "🔒 Practice table: your follows, street talk and phone tap stay on this device.",
      reveal: "🔓 Practice table: the reveal comes from your browser, not a contract.",
    };
  return {
    snitch: "🔒 The snitch is picked by an encrypted contract on Sepolia. Nobody can read it, not even us, until you cash out.",
    results: "🔒 Your loot, Wanted level and job results are encrypted. Only your key can open them.",
    clues: "🔒 Follows, street talk and the phone tap answer you alone. Nobody else on-chain can read them.",
    reveal: "🔓 Cashing out unlocks the snitch for everyone, with a proof from Zama's key service. Nobody can fake the score.",
  };
}
