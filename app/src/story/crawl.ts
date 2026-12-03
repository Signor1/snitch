import type { CrawlPart } from "../components/Crawl";
import { DAILY_ID, ENDLESS_ID } from "../game/modes";
import type { Chapter, Mode } from "../game/data";
import { DIFFICULTY_PLAIN, W, privacy } from "../game/words";

// The briefing that rolls up before the first job: story, how to play, what's new, and who can see what.

/** The whole loop, for the first time a player sits down. */
export const HOW_TO_PLAY: CrawlPart[] = [
  { heading: "Prep", body: "Before each job, make one move: case the place (free), buy the plans, or pay off a cop." },
  { heading: "Pick the crew", body: "Tap people to fill every seat. The right skill in the right seat glows cyan and pays more." },
  { heading: "Do the job", body: "Answer the radio before the timer runs out, then do the hands-on part yourself: crack the safe, smash the case, grab the cash." },
  { heading: "Find the snitch", body: `The case board shows who went on every job. If the police were waiting, the snitch was probably on that crew. Use ${W.tail} and ${W.rumour} to learn more. ${W.accuse} the snitch and your ${W.bag.toLowerCase()} doubles.` },
  { heading: "Know when to stop", body: `Police add to your ${W.heat} level. At 3 you're ${W.heatMax} and lose everything. ${W.walk} any time to keep your ${W.bag.toLowerCase()}.`, tone: "heat" },
];

/** What each chapter adds, in plain words. */
const NEW_RULE: Record<number, CrawlPart> = {
  1: { heading: "New: skills", body: "Every crew member has a skill. A driver in the driver's seat, a safecracker on the safe: the right person in the right seat pays more." },
  2: { heading: `New: the ${W.wiretap}`, body: `Pick two people. The ${W.wiretap} tells you, for certain, whether the snitch is one of them. Once per chapter. It never lies.` },
  3: { heading: `New: a ${W.skimmer}`, body: `Someone else is stealing from you. When the ${W.skimmer.toLowerCase()} is on a clean job, half the loot goes missing. They are never the snitch.`, tone: "heat" },
  4: { heading: "New: two snitches", body: `Two people are talking. ${W.accuse} one and your loot doubles, but the other one keeps talking.`, tone: "heat" },
  5: { heading: "New: the snitch recruits", body: "If you haven't caught the snitch by job 4, they turn a second crew member in secret. Be quick.", tone: "heat" },
  6: { heading: "New: loyalty", body: `Wrong ${W.accuse.toLowerCase()}s and police nights wear down the crew's trust. Too low and people refuse to work. Before the last job, the crew votes someone out.`, tone: "heat" },
  7: { heading: "New: maybe nobody", body: `This time there may be NO snitch at the table: the tips come from outside. Every ${W.accuse.toLowerCase()} could be wrong. Knowing when not to accuse is the test.`, tone: "heat" },
  8: { heading: "The finale", body: "One heist in eight parts. Everything carries over. Police at the very last part means you're busted, whatever your Wanted level.", tone: "heat" },
  [DAILY_ID]: { heading: "The daily job", body: "Everyone in the world plays this exact table today, with the same snitch. Compare your loot with friends." },
  [ENDLESS_ID]: { heading: "Endless night", body: "Twenty jobs, each bigger than the last. Not caught by job 8? The snitch turns someone else. Cash out before it all goes wrong." },
};

const SEEN = "snitch:howto:seen";
export const sawHowTo = () => {
  try {
    return localStorage.getItem(SEEN) === "1";
  } catch {
    return false;
  }
};
export const markHowTo = () => {
  try {
    localStorage.setItem(SEEN, "1");
  } catch {
    /* private mode */
  }
};

export function briefParts(chapter: Chapter, mode: Mode, opts: { onChain: boolean; room: boolean; fullHowTo: boolean; favors: number }): CrawlPart[] {
  const lock = privacy(opts.onChain);
  // The prologue teaches by playing: one goal, and Ash shows the rest as it comes up.
  if (chapter.prologue)
    return [
      { heading: "Your goal", body: "Three jobs with Ash. Somebody at this table talks to the police. Watch who goes on each job.", lock: "🔒 Practice table: the snitch is picked in your browser and stays hidden. Nothing here goes on-chain." },
    ];
  const parts: CrawlPart[] = [
    { heading: "The story", body: chapter.tagline, tone: "violet" },
    {
      heading: "Your goal",
      body: `Pull off ${chapter.jobs.length} jobs and bring the loot home. One person at this table is the snitch, feeding the police. Find them, or cash out before you're busted.`,
      lock: lock.snitch,
    },
  ];
  if (opts.fullHowTo) parts.push(...HOW_TO_PLAY.slice(0, 3), { ...HOW_TO_PLAY[3], lock: lock.clues }, { ...HOW_TO_PLAY[4], lock: lock.results });
  else parts.push({ heading: "Every job", body: `Prep, pick the crew, do the job, then work out who's talking. ${W.accuse} right: loot doubles. ${W.heat} 3: busted.`, lock: lock.results });
  const extra = NEW_RULE[chapter.id];
  if (extra) parts.push(extra);
  if (opts.room)
    parts.push({
      heading: "Playing with friends",
      body: "Friends at the table play their own seats. One of them might be the snitch.",
      lock: "🔒 Each friend's role is sealed: only they can see it. Their 'talk or stay quiet' is sealed too. The contract keeps only whether the snitch talked.",
    });
  parts.push({
    heading: `${mode.name} · ${DIFFICULTY_PLAIN[mode.id]}`,
    body: `You get ${opts.favors} ${opts.favors === 1 ? W.tail : W.tails} this run.${mode.mult > 1 ? ` Score x${mode.mult}.` : ""} When you cash out, the snitch is revealed.`,
    lock: lock.reveal,
  });
  return parts;
}
