import type { Member } from "./data";
import type { Evidence } from "./suspicion";

// The case board: who went on which job, which jobs the police knew about, and what follows and
// street talk turned up. It shows only what happened; the one inference it draws is the plain one
// ("on every job the police knew about"), and it says when bad luck could explain a police night.

export type Sighting = "seen" | "clear";

export interface BoardJob {
  /** 0-based job index in the chapter. */
  index: number;
  tipped: boolean;
  team: number[];
}

export interface BoardRow {
  id: number;
  name: string;
  /** One entry per job on the board: was this person on that crew? */
  went: boolean[];
  /** Police jobs this person was on. */
  police: number;
  /** The latest follow or street talk about them. */
  sighting?: Sighting;
  /** Called out: right (caught) or wrong (walked out). */
  called?: "right" | "wrong";
  /** Still a live suspect by the plain rule. */
  suspect: boolean;
}

export interface Board {
  jobs: BoardJob[];
  rows: BoardRow[];
  /** One plain sentence: what the board says right now. */
  summary: string;
}

const list = (names: string[]) => (names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

export function board(crew: Pick<Member, "id" | "name">[], log: Evidence[], out: number[] = []): Board {
  const jobs: BoardJob[] = [];
  const sighting = new Map<number, Sighting>();
  const called = new Map<number, "right" | "wrong">();
  for (const e of log) {
    if (e.kind === "job") jobs.push({ index: jobs.length, tipped: e.tipped, team: e.team });
    else if (e.kind === "tail" || e.kind === "rumour") sighting.set(e.member, e.seen ? "seen" : "clear");
    else if (e.kind === "accuse") called.set(e.member, e.right ? "right" : "wrong");
  }
  const hot = jobs.filter((j) => j.tipped);
  const caught = [...called.values()].includes("right");

  const rows: BoardRow[] = crew.map((m) => {
    const went = jobs.map((j) => j.team.includes(m.id));
    const police = hot.filter((j) => j.team.includes(m.id)).length;
    const gone = out.includes(m.id) || called.has(m.id);
    const onEvery = hot.length > 0 && police === hot.length;
    const suspect = !gone && !caught && (sighting.get(m.id) === "seen" || (onEvery && sighting.get(m.id) !== "clear"));
    return { id: m.id, name: m.name, went, police, sighting: sighting.get(m.id), called: called.get(m.id), suspect };
  });

  return { jobs, rows, summary: summarise(rows, jobs, caught) };
}

function summarise(rows: BoardRow[], jobs: BoardJob[], caught: boolean): string {
  const hot = jobs.filter((j) => j.tipped);
  if (caught) return "You caught the snitch. From here, only bad luck brings the police.";
  if (!jobs.length) return "Nothing yet. Every job you send goes on this board.";
  const seen = rows.filter((r) => r.sighting === "seen" && !r.called).map((r) => r.name);
  const sus = rows.filter((r) => r.suspect).map((r) => r.name);
  if (!hot.length) return seen.length ? `No police yet, but ${list(seen)} ${seen.length === 1 ? "was" : "were"} seen near the precinct.` : "No police yet. A clean job doesn't clear anyone: the snitch can keep quiet.";
  const which = hot.length === 1 ? `Police came on job ${hot[0].index + 1}.` : `Police came on ${hot.length} jobs.`;
  if (!sus.length) return `${which} Nobody was on all of them: one was probably bad luck.`;
  const on = sus.filter((n) => !seen.includes(n));
  const parts = [which];
  if (on.length) parts.push(hot.length === 1 ? `${list(on)} ${on.length === 1 ? "was" : "were"} on that crew.` : `${list(on)} ${on.length === 1 ? "was" : "were"} on every one of them.`);
  if (seen.length) parts.push(`${list(seen)} ${seen.length === 1 ? "was" : "were"} seen near the precinct.`);
  return parts.join(" ");
}
