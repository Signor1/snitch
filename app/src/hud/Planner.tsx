import clsx from "clsx";
import { ChevronRight, DoorOpen, Footprints, Gavel, PhoneCall, Users } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { create } from "zustand";
import { Button, Ritual, money } from "../components/ui";
import { board } from "../game/board";
import { jobTake, teamSize, type Member } from "../game/data";
import { away, need, useSnitch, type State, type Tool } from "../game/store";
import { suspicion } from "../game/suspicion";
import { barred, blackout, teamProblem } from "../game/tasks";
import { W } from "../game/words";
import { CaseBoard } from "./CaseBoard";
import { Sheet, SheetHead } from "../components/Sheet";

// Planning between jobs, one decision at a time:
//   menu     what to do next: plan the job, follow, tap phones, call out, cash out
//   pick     choose people, one seat (or one person) at a time
//   confirm  what's about to happen, and the button that does it
// The prologue's first jobs have nothing to choose but the crew, so they open on "pick".

export type PlanStep = "menu" | "pick" | "confirm" | "cashout";

/** The current step, for Ash's tutorial. */
export const usePlanStep = create<{ step: PlanStep }>(() => ({ step: "menu" }));

const BUSY_COPY: Record<string, string> = {
  tail: "Following them through the rain. Only you will see the answer",
  wiretap: "Listening in. Only you will hear it",
  accuse: "The room goes quiet",
  end: "Counting the loot. Unlocking who the snitch was",
};

interface ToolInfo {
  id: Tool;
  label: string;
  body: string;
  icon: ReactNode;
  off?: string;
}

function toolsFor(s: State): ToolInfo[] {
  const chapter = s.chapter!;
  const job = chapter.jobs[s.job];
  const pro = !!chapter.prologue;
  const dark = blackout(job);
  const left = s.crew.length - s.out.length;
  const out: ToolInfo[] = [];
  if (job) out.push({ id: "team", label: `Plan the ${job.name.toLowerCase()}`, body: `${teamSize(job)} seats, up to ${money(jobTake(job))}`, icon: <Users className="size-5" aria-hidden /> });
  if (!pro || s.job >= 2)
    out.push({ id: "tail", label: "Follow someone", body: s.favors > 0 ? `${s.favors} left. See if they meet the police.` : "None left this run.", icon: <Footprints className="size-5" aria-hidden />, off: s.favors <= 0 ? "none left" : dark ? "phones are off tonight" : undefined });
  if (chapter.wiretap)
    out.push({ id: "wiretap", label: "Tap two phones", body: s.wiretapUsed ? "Used this run." : "Tells you for certain if the snitch is one of them. Once.", icon: <PhoneCall className="size-5" aria-hidden />, off: s.wiretapUsed ? "used" : dark ? "phones are off tonight" : undefined });
  if (!pro) out.push({ id: "accuse", label: `${W.accuse} the snitch`, body: "Right: your loot doubles. Wrong: Wanted goes up.", icon: <Gavel className="size-5" aria-hidden />, off: s.caught ? "already caught" : left <= 1 ? "nobody left" : undefined });
  return out;
}

/** With only the crew to pick, there is no menu. */
const first = (s: State): PlanStep => (toolsFor(s).length === 1 && !!s.chapter?.prologue ? "pick" : "menu");

export function Planner() {
  const s = useSnitch();
  const chapter = s.chapter!;
  const job = chapter.jobs[s.job];
  const [step, setStep] = useState<PlanStep>(() => first(s));
  const n = need(s.tool, chapter, s.job);
  const stuck = !job || s.crew.length - s.out.length - s.benched.length < (job ? teamSize(job) : 0);

  useEffect(() => usePlanStep.setState({ step }), [step]);
  // a new job, or a move that just finished: back to the start
  useEffect(() => {
    if (!s.busy) setStep(first(useSnitch.getState()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.job, s.busy]);
  // the last pick moves on by itself
  useEffect(() => {
    if (step === "pick" && n > 0 && s.selected.length === n) setStep("confirm");
  }, [step, n, s.selected.length]);

  // Rush jobs: at zero the crew picks for you.
  const rush = job?.task.kind === "rush" && !stuck ? job.task.seconds : 0;
  const [clock, setClock] = useState(rush);
  useEffect(() => {
    setClock(rush);
    if (!rush) return;
    const id = setInterval(() => setClock((x) => x - 1), 1000);
    return () => clearInterval(id);
  }, [rush, s.job]);
  useEffect(() => {
    if (rush && clock <= 0 && !s.busy) s.rushOut();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock]);

  const open = (tool: Tool) => {
    s.setTool(tool);
    setStep("pick");
  };
  const home = () => {
    s.setTool("team");
    setStep(first(s));
  };
  const back = () => {
    if (step === "confirm") {
      // step back onto the last seat, or the last person picked
      const last = s.selected[s.selected.length - 1];
      if (last !== undefined) s.tap(last);
      return setStep("pick");
    }
    if (step === "pick" && s.tool === "team" && s.selected.length) return s.tap(s.selected[s.selected.length - 1]);
    home();
  };
  // nothing to go back to on the first seat when there is no menu
  const canBack = step !== "menu" && !(step === "pick" && first(s) === "pick" && !s.selected.length);

  const timer = rush > 0 && s.tool === "team" && (step === "pick" || step === "confirm") ? (
    <span className={clsx("num shrink-0 rounded px-2 py-0.5 text-sm", clock <= 8 ? "bg-heat/15 text-heat" : "bg-cyan/10 text-cyan")}>0:{String(Math.max(0, clock)).padStart(2, "0")}</span>
  ) : null;

  return (
    <Sheet label="Plan">
        {s.busy && s.busy !== "job" ? (
          <div className="flex min-h-36 items-center justify-center p-6">
            <Ritual chain={s.onChain} phase={s.phase ?? "sending"} label={BUSY_COPY[s.busy]} />
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${step}-${s.tool}-${step === "pick" ? s.selected.length : ""}`}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="flex min-h-0 flex-col"
            >
              {step === "menu" && <Menu open={open} cashOut={() => setStep("cashout")} />}
              {step === "pick" && <Pick back={canBack ? back : undefined} timer={timer} />}
              {step === "confirm" && <Confirm back={back} timer={timer} />}
              {step === "cashout" && <CashOut back={home} />}
            </motion.div>
          </AnimatePresence>
        )}
    </Sheet>
  );
}

function Menu({ open, cashOut }: { open(t: Tool): void; cashOut(): void }) {
  const s = useSnitch();
  const b = useMemo(() => board(s.crew, s.log, s.out), [s.crew, s.log, s.out]);
  const [showBoard, setShowBoard] = useState(false);
  const tools = toolsFor(s);
  const [plan, ...rest] = tools;
  const pro = !!s.chapter?.prologue;
  return (
    <>
      <SheetHead title="What now?" />
      <div className="min-h-0 space-y-3 overflow-y-auto sm:space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
        {s.note && (
          <div role="status" className={clsx("rounded-md border-l-[3px] bg-white/[0.04] px-4 py-3 sm:px-5 sm:py-4", s.note.tone === "bad" ? "border-heat" : s.note.tone === "good" ? "border-cyan" : "border-mist-dim")}>
            <p className={clsx("font-semibold", s.note.tone === "bad" ? "text-heat" : s.note.tone === "good" ? "text-cyan" : "text-mist")}>{s.note.title}</p>
            <p className="mt-0.5 text-base text-mist-dim">{s.note.body}</p>
          </div>
        )}

        {b.jobs.length > 0 && (
          <div data-guide="board" className="rounded-md bg-white/[0.04] px-4 py-3 sm:px-5 sm:py-4">
            <p className="text-sm font-semibold text-mist-dim">Case board</p>
            <p className="mt-1 text-base leading-snug text-mist">{b.summary}</p>
            <button type="button" onClick={() => setShowBoard(!showBoard)} aria-expanded={showBoard} className="mt-2 -ml-1 rounded px-1 py-1 text-sm font-semibold text-cyan hover:underline">
              {showBoard ? "Hide the board" : "Show the board"}
            </button>
            {showBoard && <CaseBoard b={{ ...b, summary: "" }} className="mt-2 [&_figcaption]:hidden" />}
          </div>
        )}

        {plan && (
          <button type="button" data-guide={`tool-${plan.id}`} onClick={() => open(plan.id)} className="flex min-h-16 w-full items-center gap-4 rounded-md bg-cyan px-4 py-3 sm:px-5 sm:py-4 text-left text-ink transition-colors hover:bg-cyan-hot">
            {plan.icon}
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold">{plan.label}</span>
              <span className="block text-sm text-ink/70">{plan.body}</span>
            </span>
            <ChevronRight className="size-5 shrink-0" aria-hidden />
          </button>
        )}

        {(rest.length > 0 || !pro) && (
          <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-md bg-white/[0.04]">
            {rest.map((t) => (
              <li key={t.id}>
                <button type="button" data-guide={`tool-${t.id}`} disabled={!!t.off} onClick={() => open(t.id)} className="flex min-h-14 w-full items-center gap-4 px-4 py-3 sm:px-5 sm:py-4 text-left transition-colors enabled:hover:bg-white/[0.05] disabled:opacity-45">
                  <span className={t.id === "accuse" ? "text-heat" : "text-mist-dim"}>{t.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-mist">{t.label}</span>
                    <span className="block text-sm text-mist-dim">{t.off ? `Not now: ${t.off}.` : t.body}</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-mist-faint" aria-hidden />
                </button>
              </li>
            ))}
            {!pro && (
              <li>
                <button type="button" data-guide="walk" onClick={cashOut} className="flex min-h-14 w-full items-center gap-4 px-4 py-3 sm:px-5 sm:py-4 text-left transition-colors hover:bg-white/[0.05]">
                  <DoorOpen className="size-5 text-mist-dim" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-mist">{W.walk}</span>
                    <span className="block text-sm text-mist-dim">Keep {money(s.bag)} and end the run.</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-mist-faint" aria-hidden />
                </button>
              </li>
            )}
          </ul>
        )}
      </div>
    </>
  );
}

const SEAT_TITLE: Record<string, string> = {
  Driver: "Who drives?",
  Muscle: "Who's the muscle?",
  Lookout: "Who keeps watch?",
  Inside: "Who goes in first?",
  Safecracker: "Who cracks the safe?",
  Hacker: "Who handles the alarms?",
};

function Pick({ back, timer }: { back?: () => void; timer: ReactNode }) {
  const s = useSnitch();
  const chapter = s.chapter!;
  const job = chapter.jobs[s.job];
  const team = s.tool === "team";
  const seat = team ? job?.roles[s.selected.length] : undefined;
  const n = need(s.tool, chapter, s.job);
  const name = (i: number) => s.crew[i]?.name ?? "";

  let title = "";
  let sub = "";
  if (team && seat) {
    title = SEAT_TITLE[seat] ?? `Pick your ${seat.toLowerCase()}`;
    sub = `Seat ${s.selected.length + 1} of ${n}${s.selected.length ? `. ${s.selected.map((m, i) => `${job!.roles[i]}: ${name(m)}`).join(", ")}` : ""}`;
  } else if (s.tool === "tail") {
    title = "Who should be followed tonight?";
    sub = "If they meet the police, your follow sees it. Only you will know.";
  } else if (s.tool === "wiretap") {
    title = s.selected.length ? `And whose phone with ${name(s.selected[0])}'s?` : "Whose phones do you tap?";
    sub = "Pick two. The tap tells you for certain if the snitch is one of them.";
  } else if (s.tool === "accuse") {
    title = "Who is the snitch?";
    sub = "Pick the one you're sure about. You'll confirm on the next step.";
  }

  return (
    <>
      <SheetHead title={title} sub={sub} back={back} right={timer} />
      <div data-guide="crew" className="min-h-0 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
        <People seat={seat} />
      </div>
    </>
  );
}

/** Everyone at the table, with what you know about them. */
function People({ seat }: { seat?: string }) {
  const s = useSnitch();
  const chapter = s.chapter!;
  const job = chapter.jobs[s.job];
  const team = s.tool === "team";
  const b = useMemo(() => board(s.crew, s.log, s.out), [s.crew, s.log, s.out]);
  // the prologue teaches with the board, not percentages; hard mode has none
  // and before the first job there is nothing to go on
  const meter = s.mode.id < 2 && !s.caught && !blackout(job) && !chapter.prologue && s.log.length > 0;
  const odds = useMemo(() => suspicion(s.crew.length, s.mode, s.log, chapter.rules, s.job), [s.crew.length, s.mode, s.log, chapter.rules, s.job]);
  const top = Math.max(...odds);

  return (
    <ul className="grid grid-cols-2 gap-2">
      {s.crew.map((m: Member, i) => {
        const row = b.rows[i];
        const gone = s.out.includes(m.id);
        const locked = s.benched.includes(m.id);
        const sits = team && barred(job, m.id);
        const picked = s.selected.includes(m.id);
        const off = gone || (team && (locked || sits || picked));
        const right = team && seat && m.role === seat;
        const needed = team && job?.task.kind === "need" && job.task.member === m.id;
        const facts: { text: string; tone?: "heat" | "cyan" }[] = [];
        if (gone) facts.push({ text: row?.called === "right" ? "Caught" : "Walked out" });
        else if (team && locked) facts.push({ text: "Locked up tonight" });
        else if (team && sits) facts.push({ text: "Sits this one out" });
        else if (picked && team) facts.push({ text: `In: ${job?.roles[s.selected.indexOf(m.id)].toLowerCase()}` });
        else {
          if (right) facts.push({ text: "Right skill", tone: "cyan" });
          if (needed) facts.push({ text: "Needed", tone: "cyan" });
          if (row?.sighting === "seen") facts.push({ text: "Seen at precinct", tone: "heat" });
          else if (row?.police) facts.push({ text: row.police === 1 ? "On a police job" : `On ${row.police} police jobs`, tone: "heat" });
          if (row?.sighting === "clear") facts.push({ text: "Nothing odd seen" });
        }
        const pct = Math.round(odds[i] * 100);
        const hot = odds[i] === top && s.log.length > 0;
        return (
          <li key={m.id}>
            <button
              type="button"
              disabled={off}
              onClick={() => s.tap(m.id)}
              className={clsx("flex h-full min-h-[4rem] w-full flex-col items-start rounded-md px-3 py-2 sm:px-3.5 sm:py-2.5 text-left transition-colors", off ? "bg-white/[0.02] opacity-50" : right || needed ? "bg-cyan/[0.1] shadow-[inset_0_0_0_1px_rgb(0_229_255/0.35)] hover:bg-cyan/[0.16]" : "bg-white/[0.06] hover:bg-white/[0.1]")}
            >
              <span className="flex w-full items-baseline justify-between gap-2">
                <span className="truncate text-base leading-tight font-semibold text-mist sm:text-lg">{m.name}</span>
                {meter && !gone && <span className={clsx("shrink-0 text-sm font-semibold tabular-nums", hot ? "text-heat" : "text-mist-dim")}>{pct}%</span>}
              </span>
              <span className="text-sm text-mist-dim">{m.role}</span>
              {facts.length > 0 && (
                <span className="mt-1 block text-sm leading-snug">
                  {facts.map((f, k) => (
                    <span key={k} className={clsx("block", f.tone === "heat" ? "text-heat" : f.tone === "cyan" ? "text-cyan" : "text-mist-dim")}>
                      {f.text}
                    </span>
                  ))}
                </span>
              )}
            </button>
          </li>
        );
      })}
      {meter && <li className="col-span-2 px-1 pt-1 text-sm text-mist-dim">% is how likely each one is the snitch, from everything you've seen.</li>}
    </ul>
  );
}

function Confirm({ back, timer }: { back(): void; timer: ReactNode }) {
  const s = useSnitch();
  const chapter = s.chapter!;
  const job = chapter.jobs[s.job];
  const name = (i: number) => s.crew[i]?.name ?? "";
  const problem = s.tool === "team" ? teamProblem(job, s.selected, away(s), s.crew) : null;

  if (s.tool === "team" && job) {
    const right = s.selected.filter((m, i) => s.crew[m]?.role === job.roles[i]).length;
    return (
      <>
        <SheetHead title={`Ready for the ${job.name.toLowerCase()}?`} sub={right ? `${right} in the right seat: more loot.` : "Nobody in their own seat. It still pays, just less."} back={back} right={timer} />
        <div className="min-h-0 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
          <ul className="divide-y divide-white/[0.06] rounded-md bg-white/[0.04]">
            {s.selected.map((m, i) => (
              <li key={m} className="flex items-baseline justify-between gap-3 px-5 py-3.5">
                <span className="text-mist-dim">{job.roles[i]}</span>
                <span className={clsx("font-semibold", s.crew[m]?.role === job.roles[i] ? "text-cyan" : "text-mist")}>{name(m)}</span>
              </li>
            ))}
          </ul>
          {problem && <p className="mt-3 text-base text-heat">{problem}</p>}
          <Button data-guide="go" kind="cyan" size="lg" className="mt-4 w-full" disabled={!!problem} onClick={() => void s.go()}>
            Send the crew
          </Button>
        </div>
      </>
    );
  }

  const one = name(s.selected[0]);
  const copy: Record<string, { title: string; body: string; cta: string; kind: "cyan" | "heat" }> = {
    tail: { title: `Follow ${one} tonight?`, body: "Follows are usually right, not always. Only you will see what they find.", cta: "Follow them", kind: "cyan" },
    wiretap: { title: `Tap ${one} and ${name(s.selected[1])}?`, body: "The tap never lies. You can only do this once.", cta: "Listen in", kind: "cyan" },
    accuse: { title: `Call out ${one}?`, body: `If you're right, your loot doubles. If you're wrong, ${one} walks out for good and your Wanted level goes up.`, cta: `Call out ${one}`, kind: "heat" },
  };
  const c = copy[s.tool];
  if (!c) return null;
  return (
    <>
      <SheetHead title={c.title} sub={c.body} back={back} />
      <div className="px-5 pb-5 sm:px-6 sm:pb-6">
        <Button data-guide="go" kind={c.kind} size="lg" className="w-full" onClick={() => void s.go()}>
          {c.cta}
        </Button>
      </div>
    </>
  );
}

function CashOut({ back }: { back(): void }) {
  const s = useSnitch();
  return (
    <>
      <SheetHead title="Cash out now?" sub={`You keep ${money(s.bag)}. The run ends and you find out who the snitch was.`} back={back} />
      <div className="px-5 pb-5 sm:px-6 sm:pb-6">
        <Button kind="mist" size="lg" className="w-full" onClick={() => void s.walk()}>
          Cash out with {money(s.bag)}
        </Button>
      </div>
    </>
  );
}
