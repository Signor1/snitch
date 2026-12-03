import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { board } from "../game/board";
import { useSnitch, type State } from "../game/store";
import { W } from "../game/words";
import { useProfile } from "../settings/store";
import { usePlanStep, type PlanStep } from "./Planner";

// Shown once, the first time a player reaches each step. In the prologue, Ash walks you through it instead
// (see Guide below), pointing at the real button.
const TIPS: Record<string, string> = {
  scout: "Prep: before every job, make one move. Not sure? Case the place: it's free, and you'll see what's coming.",
  plan: "Pick one person for each seat. A name in cyan has the right skill for that seat, and that pays more.",
  choice: "Things go wrong on every job. Decide before the clock runs out, or the crew decides for you.",
  game: "This part's on you. Do it well and the loot goes up. Do it badly and the street notices.",
  route: "The police are here. Pick the way out. A good driver at the wheel makes every route safer.",
  aftermath: "Check the case board after every job. Whoever was on every job the police knew about is your best suspect. Street talk is a free clue.",
  tools: `Between jobs, this menu lets you ${W.tail.toLowerCase()} someone, ${W.accuse.toLowerCase()} the snitch or cash out. Call out the right one and your loot doubles.`,
};

const seen = (k: string) => {
  try {
    return localStorage.getItem("snitch:coach:" + k) === "1";
  } catch {
    return true;
  }
};
const mark = (k: string) => {
  try {
    localStorage.setItem("snitch:coach:" + k, "1");
  } catch {
    /* private mode */
  }
};

export function Coach() {
  const status = useSnitch((s) => s.status);
  const prompt = useSnitch((s) => s.prompt?.kind);
  const job = useSnitch((s) => s.job);
  const prologue = useSnitch((s) => !!s.chapter?.prologue);
  const step = prompt ?? (status === "plan" && job > 0 ? "tools" : status);
  const tutorial = useProfile((s) => s.settings.tutorial);
  const [tip, setTip] = useState<string | null>(null);

  useEffect(() => {
    if (!tutorial) return setTip(null);
    // the prologue has its own guide
    if (prologue) {
      // only what the prologue actually teaches; prep, the radio and the getaway come later
      if (step === "plan" || step === "aftermath" || step === "game") mark(step);
      return setTip(null);
    }
    if (!TIPS[step] || seen(step)) return setTip(null);
    // "plan" and "tools" share a screen: show the team tip first.
    if (step === "tools" && !seen("plan")) return;
    setTip(step);
    mark(step);
  }, [step, prologue, tutorial]);

  useEffect(() => {
    if (!tip) return;
    const t = setTimeout(() => setTip(null), 12000);
    return () => clearTimeout(t);
  }, [tip]);

  return (
    <>
      {prologue && tutorial && <Guide />}
      <AnimatePresence>
        {tip && (
          <motion.div
            key={tip}
            role="status"
            initial={{ y: -16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -10, opacity: 0 }}
            className="panel pointer-events-auto fixed top-24 left-1/2 z-50 w-[min(30rem,92vw)] -translate-x-1/2 rounded-lg border-l-[3px] border-[#ffc98a] py-3 pr-2 pl-4"
          >
            <TipHead label="Tip" onClose={() => setTip(null)} onSkip={() => (setTip(null), turnOff())} skip="Turn tips off" />
            <p className="mt-1 pr-2 text-base text-mist">{TIPS[tip]}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

const turnOff = () => useProfile.getState().set({ tutorial: false });

/** The bubble's top line: who's talking, a way to stop the tutorial, and a close button. */
function TipHead({ label, skip, onSkip, onClose }: { label: string; skip: string; onSkip(): void; onClose(): void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="eyebrow min-w-0 flex-1 truncate text-[#ffc98a]">{label}</span>
      <button type="button" onClick={onSkip} className="shrink-0 rounded-md px-2.5 py-1.5 text-sm font-semibold whitespace-nowrap text-mist-dim transition-colors hover:bg-white/[0.08] hover:text-mist">
        {skip}
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="grid size-9 shrink-0 place-items-center rounded-full bg-white/[0.06] text-mist-dim transition-colors hover:bg-white/[0.1] hover:text-mist"
      >
        <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
          <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

/** What the prologue teaches now, and which real control it points at. One new idea per job. */
function guideFor(s: State, step: PlanStep): { target: string; text: string } | null {
  const p = s.prompt?.kind;
  if (p === "game") return { target: "game", text: "This part's on you. Do it well and you bring home more loot." };
  if (p || s.busy) return null;
  const red = board(s.crew, s.log, s.out).rows.filter((r) => r.suspect).map((r) => r.name);
  if (s.status === "aftermath" && s.after) {
    if (s.after.index === 0) return { target: "board-after", text: "This is your case board. It remembers who went on every job. A clean job proves nothing, so nobody is cleared yet." };
    if (s.after.index === 1) return { target: "board-after", text: `The police knew we were coming. Whoever talked was on this crew: ${red.join(" or ")}, in red.` };
    return null;
  }
  if (s.status !== "plan") return null;
  // the planner shows one step at a time; Ash speaks to the step on screen
  const followed = s.log.find((e) => e.kind === "tail");
  if (step === "menu") {
    if (s.job === 2 && !followed && s.favors > 0) return { target: "tool-tail", text: `Before the big one, let's be sure. Have ${red.join(" or ")} followed tonight.` };
    if (followed?.kind === "tail")
      return { target: "tool-team", text: followed.seen ? `${s.crew[followed.member]?.name} met the police. Now we know. Plan the harbour.` : `${s.crew[followed.member]?.name} did nothing odd. That leaves ${red.join(" or ")}. Plan the harbour.` };
    return null;
  }
  if (step === "pick") {
    if (s.tool === "tail") return { target: "crew", text: `Tap ${red.join(" or ")}.` };
    if (s.tool !== "team" || s.selected.length) return null;
    if (s.job === 0) return { target: "crew", text: "Pick a crew, one seat at a time. A name in cyan has the right skill for the seat." };
    if (s.job === 1) return { target: "crew", text: "Same again for the bookmaker. Watch who you send." };
    return null;
  }
  if (step === "confirm") return { target: "go", text: s.tool === "tail" ? "Tap Follow them." : "Crew ready. Tap Send the crew." };
  return null;
}

type Box = { x: number; y: number; w: number; h: number; /** Where the bubble must stay above. */ clear: number };

/** Prompts that fill the screen: Ash docks under the status bar and the prompt moves down to make room. */
const DOCKED = new Set(["decision", "route", "game"]);
/** Targets on the aftermath sheet, which covers the whole screen: Ash docks at the very top. */
const DOCKED_TOP = new Set(["rumour", "after-next", "board-after"]);

/** A ring on the real control, with Ash's instruction beside it. The ring never blocks a tap. */
function Guide() {
  const step = usePlanStep((p) => p.step);
  // a string, so the selector result is stable between renders
  const key = useSnitch((s) => {
    const g = guideFor(s, step);
    return g ? `${g.target}\n${g.text}` : "";
  });
  // closing hides this one instruction; the next step brings Ash back
  const [closed, setClosed] = useState("");
  const shown = key && key !== closed ? key : "";
  const [target, text] = shown ? shown.split("\n") : [undefined, undefined];
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    setBox(null);
    if (!target) return;
    let raf = 0;
    let last = "";
    const find = () => {
      // the first one on screen: some targets have a phone and a desktop version
      const el = [...document.querySelectorAll<HTMLElement>(`[data-guide="${target}"]`)].find((x) => x.getBoundingClientRect().width > 0);
      const r = el?.getBoundingClientRect();
      // anything marked data-guide-above sits over the target and must stay readable too
      let top = r?.top;
      const stack = [...document.querySelectorAll<HTMLElement>("[data-guide-above]")].map((o) => o.getBoundingClientRect()).sort((a, b) => b.top - a.top);
      for (const q of stack) if (r && top !== undefined && q.height > 0 && q.bottom <= top + 12 && top - q.top < 480) top = q.top;
      const next = r && r.width > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height, clear: top ?? r.top } : null;
      const k = JSON.stringify(next);
      if (k !== last) {
        last = k;
        setBox(next);
      }
      raf = requestAnimationFrame(find);
    };
    raf = requestAnimationFrame(find);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  const docked = !!target && (DOCKED.has(target) || DOCKED_TOP.has(target));
  const bubble = useRef<HTMLDivElement>(null);
  const [bh, setBh] = useState(130);
  useEffect(() => {
    const root = document.documentElement.style;
    const el = bubble.current;
    if (!el) return root.setProperty("--guide-h", "0px");
    const set = () => {
      setBh(el.offsetHeight);
      root.setProperty("--guide-h", docked ? `${Math.round(el.offsetHeight + 10)}px` : "0px");
    };
    const ro = new ResizeObserver(set);
    ro.observe(el);
    set();
    return () => (ro.disconnect(), root.setProperty("--guide-h", "0px"));
  });

  if (!shown || !box) return null;
  const vh = window.innerHeight;
  const vw = window.innerWidth;
  // above whatever it points at when it fits there; below only when there is no room
  const below = box.clear - bh - 12 < 64;
  const width = Math.min(340, vw - 24);
  const left = Math.max(12, Math.min(vw - width - 12, box.x + box.w / 2 - width / 2));
  const pad = 6;
  return (
    <div className="pointer-events-none fixed inset-0 z-[60]" aria-live="polite">
      <motion.div
        key={target}
        className="absolute rounded-lg border-2 border-[#ffc98a]"
        style={{ left: box.x - pad, top: box.y - pad, width: box.w + pad * 2, height: box.h + pad * 2 }}
        animate={{ opacity: [1, 0.45, 1] }}
        transition={{ repeat: Infinity, duration: 1.4 }}
      />
      <motion.div
        key={text}
        ref={bubble}
        initial={{ opacity: 0, y: below ? -8 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="panel pointer-events-auto absolute rounded-lg border-l-[3px] border-[#ffc98a] py-2.5 pr-2 pl-4"
        style={
          docked
            ? { left: Math.max(12, (vw - Math.min(560, vw - 24)) / 2), width: Math.min(560, vw - 24), top: DOCKED_TOP.has(target!) ? "max(0.75rem, env(safe-area-inset-top))" : "var(--hud-top, 14dvh)" }
            : below
              ? { left, width, top: Math.min(vh - 150, box.y + box.h + 16) }
              : vw >= 640
                ? // its bottom edge sits just above what it must not cover, however many lines it takes
                  { left, width, bottom: Math.min(vh - 120, vh - box.clear + 16) }
                : // just above what it must not cover; over the status bar if it has to be
                  { left, width, top: Math.max(64, Math.min(box.clear - bh - 12, vh * 0.3)) }
        }
      >
        <TipHead label="Ash says" skip="Skip tutorial" onSkip={turnOff} onClose={() => setClosed(key)} />
        <p className="mt-0.5 pr-2 pb-0.5 text-[1.0625rem] leading-snug text-mist">{text}</p>
      </motion.div>
    </div>
  );
}
