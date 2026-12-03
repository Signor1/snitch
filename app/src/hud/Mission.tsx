import clsx from "clsx";
import { Radio } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Button, Sealed, money } from "../components/ui";
import { audio } from "../fx/audio";
import { haptics } from "../fx/haptics";
import { HEAT_MAX, jobTake, taskCopy } from "../game/data";
import { CONTACTS, EVENTS, ROUTES, SCOUTS, hasSkill } from "../game/mission";
import { suspicion } from "../game/suspicion";
import { totalRep, useSnitch } from "../game/store";
import { FILES, fileFor } from "../story/evidence";
import { W, privacy } from "../game/words";
import { CaseBoard, useBoard } from "./CaseBoard";
import { Sheet, SheetHead } from "../components/Sheet";

const ease = [0.22, 1, 0.36, 1] as const;
const NONE: number[] = [];

export function Scout() {
  const chapter = useSnitch((s) => s.chapter)!;
  const index = useSnitch((s) => s.job);
  const crew = useSnitch((s) => s.crew);
  const benched = useSnitch((s) => s.benched);
  const scout = useSnitch((s) => s.scout);
  const voted = useSnitch((s) => s.voted);
  const job = chapter.jobs[index];
  if (!job) return null;
  if (job.boss && chapter.rules?.loyalty && !voted) return <SitDown />;
  const task = taskCopy(job.task, crew);
  return (
    <Sheet label="Prep">
      <SheetHead title={`Before the ${job.name.toLowerCase()}`} sub={job.about} />
      <div className="min-h-0 space-y-3 overflow-y-auto sm:space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
        {(job.task.kind !== "plain" || benched.length > 0 || job.boss) && (
          <div className="space-y-1 text-base">
            {job.boss && <p className="font-semibold text-heat">{W.boss}: the last job of the chapter.</p>}
            {job.task.kind !== "plain" && (
              <p className="text-mist">
                <span className="font-semibold text-cyan">{task.title}.</span> {task.body}
              </p>
            )}
            {benched.length > 0 && <p className="text-heat">{benched.map((b) => crew[b].name).join(", ")} got locked up last night and sits this one out.</p>}
          </div>
        )}
        <div>
          <p className="mb-2 text-sm font-semibold text-mist-dim">Make one move first</p>
          <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-md bg-white/[0.04]">
            {SCOUTS.map((sc) => (
              <li key={sc.id}>
                <button type="button" data-guide={`scout-${sc.id}`} onClick={() => scout(sc.id)} className="flex min-h-16 w-full items-start gap-4 px-4 py-3 sm:px-5 sm:py-4 text-left transition-colors hover:bg-white/[0.05]">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-mist">{sc.title}</span>
                    <span className="mt-0.5 block text-sm text-mist-dim">{sc.body}</span>
                  </span>
                  <span className={clsx("shrink-0 pt-0.5 text-sm tabular-nums", sc.cost ? "text-mist-dim" : "font-semibold text-cyan")}>{sc.cost ? `-${money(jobTake(job) * sc.cost)}` : "Free"}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        {!chapter.prologue && <Contacts />}
      </div>
    </Sheet>
  );
}

/** Earned with reputation; one call each per run. */
function Contacts() {
  const rep = useSnitch((s) => totalRep(s.progress));
  const used = useSnitch((s) => s.contactsUsed);
  const picked = useSnitch((s) => s.contact);
  const call = useSnitch((s) => s.callContact);
  const [open, setOpen] = useState(!!picked);
  const ready = CONTACTS.filter((c) => rep >= c.rep && !used.includes(c.id)).length;
  const chosen = CONTACTS.find((c) => c.id === picked);
  // nothing to offer until the first contact is earned
  if (!ready && !chosen) return null;
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 rounded-md px-1 py-2 text-left text-sm">
        <span className="font-semibold text-mist-dim">{chosen ? `Calling ${chosen.name} on this job` : `Call a contact, once a run (${ready} available)`}</span>
        <span className="font-semibold text-cyan">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <ul className="mt-1 divide-y divide-white/[0.06] overflow-hidden rounded-md bg-white/[0.04]">
          {CONTACTS.map((c) => {
            const locked = rep < c.rep;
            const spent = used.includes(c.id);
            return (
              <li key={c.id}>
                <button type="button" disabled={locked || spent} onClick={() => call(c.id)} aria-pressed={picked === c.id} className={clsx("flex min-h-14 w-full items-start gap-4 px-4 py-3 sm:px-5 sm:py-4 text-left transition-colors enabled:hover:bg-white/[0.05] disabled:opacity-45", picked === c.id && "bg-cyan/[0.08]")}>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-mist">{c.name}</span>
                    <span className="mt-0.5 block text-sm text-mist-dim">{c.body}</span>
                  </span>
                  <span className={clsx("shrink-0 pt-0.5 text-sm", picked === c.id ? "font-semibold text-cyan" : "text-mist-faint")}>{locked ? `${money(c.rep)} rep` : spent ? "Called" : picked === c.id ? "On this job" : ""}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Loyalty chapters: the crew votes someone out before the boss job. */
function SitDown() {
  const crew = useSnitch((s) => s.crew);
  const out = useSnitch((s) => s.out);
  const log = useSnitch((s) => s.log);
  const mode = useSnitch((s) => s.mode);
  const rules = useSnitch((s) => s.chapter?.rules);
  const done = useSnitch((s) => s.job);
  const loyalty = useSnitch((s) => s.loyalty);
  const sitDown = useSnitch((s) => s.sitDown);
  const busy = useSnitch((s) => s.busy);
  // Votes use only the clues the player has seen.
  const odds = suspicion(crew.length, mode, log, rules, done);
  const present = crew.filter((m) => !out.includes(m.id));
  const pick = present.reduce((a, b) => (odds[b.id] > odds[a.id] ? b : a), present[0]);
  const votes = Math.max(2, Math.round((present.length - 1) * Math.min(0.9, 0.45 + odds[pick.id])));
  return (
    <motion.div className="pointer-events-auto fixed inset-x-0 bottom-0 z-20 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.5, ease }}>
      <div className="panel mx-auto w-full max-w-2xl rounded-lg p-6 text-center">
        <p className="eyebrow text-heat">The sit-down</p>
        <h2 className="display mt-1 text-4xl text-mist">The crew has voted.</h2>
        <p className="mt-2 text-mist-dim">
          Before the last job, they want someone gone. {votes} of {present.length - 1} point at <span className="font-semibold text-mist">{pick.name}</span>.
        </p>
        <p className="mt-1 text-sm text-mist-dim">Going with the vote calls them out: right, your loot doubles; wrong, Wanted +1 and a loyal friend walks. Overruling the crew costs loyalty ({loyalty} now).</p>
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          <Button kind="heat" size="lg" disabled={!!busy} onClick={() => void sitDown(true, pick.id)}>
            Go with the vote: {pick.name} is out
          </Button>
          <Button kind="ghost" size="lg" disabled={!!busy} onClick={() => void sitDown(false, pick.id)}>
            Overrule them
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

/** Timed; silence picks the safe default. */
function Decision() {
  const prompt = useSnitch((s) => s.prompt);
  const answer = useSnitch((s) => s.answer);
  const crew = useSnitch((s) => s.crew);
  const team = useSnitch((s) => s.cut?.team ?? NONE);
  const job = useSnitch((s) => s.chapter?.jobs[s.job]);
  const p = prompt?.kind === "choice" ? prompt : undefined;
  const ev = p ? EVENTS[p.event] : undefined;
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!p || !ev) return;
    setLeft(p.seconds);
    audio.staticBurst();
    haptics.stamp();
    const id = setInterval(() => setLeft((x) => x - 0.1), 100);
    return () => clearInterval(id);
  }, [p?.at]);
  useEffect(() => {
    if (p && ev && left <= 0 && p.seconds > 0) answer(ev.fallback, p.at);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left <= 0]);
  if (!p || !ev || !job) return null;
  const seat = ev.from === "radio" ? -1 : job.roles.findIndex((r) => r === ev.from);
  const speaker = seat >= 0 && team[seat] !== undefined ? crew[team[seat]] : undefined;
  const who = ev.from === "radio" ? "Police radio" : speaker ? `${speaker.name} · ${ev.from.toLowerCase()}` : "Your crew";
  return (
    <motion.div key={p.at} className="pointer-events-auto fixed inset-x-0 top-[calc(var(--hud-top,14dvh)+var(--guide-h,0px))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-[11dvh] z-30 flex items-end justify-center px-4" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0, y: 10 }} transition={{ duration: 0.35, ease }}>
      <div data-guide="decision" className="panel max-h-full w-full max-w-2xl overflow-y-auto rounded-lg p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow flex items-center gap-2 text-cyan">
            <Radio className="size-4" aria-hidden />
            {who}
          </p>
          <span className={clsx("num rounded px-2 py-0.5 text-sm", left < 3 ? "bg-heat/15 text-heat" : "bg-white/[0.08] text-mist")}>{Math.max(0, left).toFixed(1)}s</span>
        </div>
        <p className="display-soft mt-2 text-xl text-mist sm:text-2xl">“{ev.line}”</p>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-line">
          <div className="h-full bg-cyan transition-[width] duration-100 ease-linear" style={{ width: `${(Math.max(0, left) / p.seconds) * 100}%` }} />
        </div>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {ev.choices.map((c, i) => (
            <button key={c.label} autoFocus={i === ev.fallback} onClick={() => (audio.select(), answer(i, p.at))} className="rounded-lg bg-white/[0.06] p-4 text-left transition-colors hover:bg-white/[0.1] ">
              <span className="display-soft block text-lg text-mist">
                <span className="num mr-2 text-cyan">{i + 1}</span>
                {c.label}
              </span>
              <span className="mt-1 block text-sm text-mist-dim">{c.hint}</span>
              {p.known && (
                <span className="mt-1.5 block text-sm text-mist-dim tabular-nums">
                  Loot {c.take >= 1 ? "+" : ""}
                  {Math.round((c.take - 1) * 100)}%, risk {c.risk > 0 ? "up" : c.risk < 0 ? "down" : "the same"}
                </span>
              )}
            </button>
          ))}
        </div>
        <p className="mt-3 text-center text-sm text-mist-dim">If the timer runs out, the crew goes with “{ev.choices[ev.fallback].label.toLowerCase()}”.</p>
      </div>
    </motion.div>
  );
}

function Getaway() {
  const prompt = useSnitch((s) => s.prompt);
  const answer = useSnitch((s) => s.answer);
  const crew = useSnitch((s) => s.crew);
  const team = useSnitch((s) => s.cut?.team ?? NONE);
  const job = useSnitch((s) => s.chapter?.jobs[s.job]);
  if (prompt?.kind !== "route" || !job) return null;
  const driver = hasSkill(job, team, crew, "Driver");
  return (
    <motion.div className="pointer-events-auto fixed inset-x-0 top-[calc(var(--hud-top,14dvh)+var(--guide-h,0px))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-[11dvh] z-30 flex items-end justify-center px-4" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}>
      <div data-guide="route" className="panel max-h-full w-full max-w-3xl overflow-y-auto rounded-lg p-4 sm:p-5">
        <p className="eyebrow text-heat">Getaway</p>
        <p className="display-soft mt-1 text-xl text-mist sm:text-2xl">Sirens on both ends. Which way?</p>
        <p className="mt-1 text-sm text-mist-dim">{driver ? "Your driver is at the wheel." : "Nobody who can really drive is at the wheel."} Risk is the chance someone gets locked up and misses the next job.</p>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
          {ROUTES.map((r, i) => (
            <button key={r.id} autoFocus={i === 0} onClick={() => (audio.select(), answer(r.id, prompt.at))} className="rounded-md bg-white/[0.06] px-5 py-4 text-left transition-colors hover:bg-white/[0.1]">
              <span className="flex items-baseline justify-between gap-3 sm:flex-col sm:gap-0.5">
                <span className="display-soft text-lg text-mist">{r.title}</span>
                <span className={clsx("shrink-0 text-sm tabular-nums", r.lift[driver ? 1 : 0] >= 0.4 ? "text-heat" : "text-mist-dim")}>{Math.round(r.lift[driver ? 1 : 0] * 100)}% risk</span>
              </span>
              <span className="mt-0.5 block text-sm text-mist-dim">{r.body}</span>
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

export function JobPrompts() {
  return (
    <AnimatePresence>
      <Decision key="d" />
      <Getaway key="g" />
    </AnimatePresence>
  );
}

/** What this job brought home, with the count behind it folded away. */
function Takings({ gained, tipped, bag, parts }: { gained: number; tipped: boolean; bag: number; parts: { label: string; value: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-md bg-white/[0.04] px-4 py-3 sm:px-5 sm:py-4">
          <p className="text-sm text-mist-dim">Brought home</p>
          <p className={clsx("num mt-0.5 text-2xl", tipped ? "text-heat" : "text-cyan")}>{money(gained)}</p>
        </div>
        <div className="rounded-md bg-white/[0.04] px-4 py-3 sm:px-5 sm:py-4">
          <p className="text-sm text-mist-dim">Total loot</p>
          <p className="num mt-0.5 text-2xl text-mist">{money(bag)}</p>
        </div>
      </div>
      {parts.length > 0 && (
        <>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="mt-2 -ml-1 rounded px-1 py-1 text-sm font-semibold text-cyan hover:underline">
            {open ? "Hide the count" : "How it was counted"}
          </button>
          {open && (
            <dl className="mt-1 space-y-1 rounded-md bg-white/[0.04] px-4 py-3 sm:px-5 sm:py-4 text-sm">
              {parts.map((p) => (
                <div key={p.label} className="flex justify-between gap-3">
                  <dt className="text-mist-dim">{p.label}</dt>
                  <dd className="text-mist tabular-nums">{p.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}
    </div>
  );
}

export function Aftermath() {
  const a = useSnitch((s) => s.after);
  const crew = useSnitch((s) => s.crew);
  const heat = useSnitch((s) => s.heat);
  const bag = useSnitch((s) => s.bag);
  const next = useSnitch((s) => s.next);
  const chapter = useSnitch((s) => s.chapter)!;
  const evidence = useSnitch((s) => s.evidence);
  const onChain = useSnitch((s) => s.onChain);
  const b = useBoard();
  if (!a) return null;
  const last = a.index + 1 >= chapter.jobs.length;
  const rumour = a.rumour && crew[a.rumour.member];
  return (
    <motion.div className="overlay pointer-events-auto z-30 bg-ink/55" style={{ paddingTop: "calc(max(1.5rem, env(safe-area-inset-top)) + var(--guide-h, 0px))" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="panel flex w-full max-w-lg flex-col gap-5 rounded-lg p-6 sm:p-7" initial={{ y: 24, scale: 0.98 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 220, damping: 24 }}>
        <div>
        <p className="eyebrow text-mist-dim">After the {a.job.name.toLowerCase()}</p>
        <h2 className={clsx("display mt-1 text-[1.85rem] leading-tight sm:text-4xl", a.tipped ? "text-heat" : "text-cyan")}>{a.tipped ? "The police were waiting." : a.short ? "Clean, but short." : "Clean."}</h2>
        <p className="mt-2 text-base text-mist-dim">
          {a.tipped
            ? a.job.forced
              ? a.job.boss
                ? "Somebody talked. Tonight you'll never know who."
                : `Wanted ${heat} of ${HEAT_MAX}. Somebody on that crew talked.`
              : `Wanted ${heat} of ${HEAT_MAX}. Either someone on that crew talked, or it was plain bad luck (${Math.round(a.odds.badLuck * 100)}% tonight).`
            : a.short
              ? "The count came back short. A pickpocket on that crew took half."
              : "Either the snitch stayed home, or kept quiet this time. Remember who went."}
        </p>
        </div>

        <div data-guide="board-after" className="rounded-lg bg-white/[0.04] p-5">
          <p className="mb-1.5 text-sm font-semibold text-mist-dim">Case board</p>
          <CaseBoard b={b} focus={a.index} />
        </div>

        <Takings gained={a.tipped ? 0 : a.gained} tipped={a.tipped} bag={bag} parts={a.odds.parts} />

        {a.lifted !== undefined && (
          <p className="rounded-md border-l-[3px] border-heat bg-white/[0.04] px-5 py-4 text-base text-mist">
            <span className="font-semibold text-heat">{crew[a.lifted].name} got locked up</span> on the way out. They'll be out by tomorrow night, but they miss the next job.
          </p>
        )}

        {rumour && (
          <div data-guide="rumour" className="rounded-md border-l-[3px] border-cyan bg-white/[0.04] px-5 py-4">
            <p className="eyebrow text-cyan">{W.rumour}: a free clue</p>
            <p className="mt-1 text-mist">
              {a.rumour!.seen ? `${rumour.name} was seen near the precinct last night.` : `${rumour.name} was drinking at Mickey's all night. Nothing odd.`}
            </p>
            <p className="mt-1 text-sm text-mist-dim">Street talk is usually right, not always.</p>
            <Sealed text={privacy(onChain).clues} className="mt-1 text-sm text-mist-dim" />
          </div>
        )}

        {a.file ? (
          <motion.div initial={{ rotate: -4, scale: 0.9, opacity: 0 }} animate={{ rotate: -1.5, scale: 1, opacity: 1 }} transition={{ delay: 0.6, type: "spring", stiffness: 160, damping: 14 }} className="bg-[#e9e4d8] px-4 py-3 text-[#2a2620] shadow-[0_20px_40px_-14px_#000]">
            <p className="text-sm font-bold tracking-[0.2em] text-[#9a1b1b] uppercase">New clue · {FILES.findIndex((f) => f.id === a.file) + 1} of {FILES.length}</p>
            <p className="mt-1 font-semibold">{FILES.find((f) => f.id === a.file)?.title}</p>
            <p className="mt-0.5 font-[cursive] text-[15px] leading-snug">{FILES.find((f) => f.id === a.file)?.text}</p>
          </motion.div>
        ) : (
          fileFor(chapter.id, a.index) &&
          !evidence.includes(fileFor(chapter.id, a.index)!.id) &&
          !a.tipped && !chapter.prologue && <p className="text-sm text-mist-dim">There was a clue in there. A perfect job (clean, nothing stolen, hands-on part 80% or better) finds it.</p>
        )}

        <Button data-guide="after-next" kind="cyan" size="lg" className="w-full" autoFocus onClick={next}>
          {heat >= HEAT_MAX ? "Busted. They're at the door" : last ? (chapter.prologue ? "What happened next" : "Count the loot") : "Back to the hideout"}
        </Button>
      </motion.div>
    </motion.div>
  );
}
