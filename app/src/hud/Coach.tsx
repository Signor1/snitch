import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { need, useSnitch, type State } from "../game/store";
import { W } from "../game/words";

// Shown once, the first time a player reaches each step. In the prologue, Ash walks you through it instead
// (see Guide below), pointing at the real button.
const TIPS: Record<string, string> = {
  scout: "Prep: before every job, make one move. Not sure? Case the place: it's free, and you'll see what's coming.",
  plan: "Tap people to fill the seats, left to right. A seat turns cyan when the right skill sits in it. Then tap Send the crew.",
  choice: "Things go wrong on every job. Decide before the clock runs out, or the crew decides for you.",
  game: "This part's on you. Do it well and the loot goes up. Do it badly and the street notices.",
  route: "The police are here. Pick the way out. A good driver at the wheel makes every route safer.",
  aftermath: "Read this every time. If the police were waiting, look hard at who was on that crew. Street talk is a free clue.",
  tools: `Between jobs you can ${W.tail} someone, or ${W.accuse} the one you think is the snitch. Get it right and your loot doubles.`,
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
  const [tip, setTip] = useState<string | null>(null);

  useEffect(() => {
    // the prologue has its own guide
    if (prologue) {
      if (TIPS[step]) mark(step);
      return setTip(null);
    }
    if (!TIPS[step] || seen(step)) return setTip(null);
    // "plan" and "tools" share a screen: show the team tip first.
    if (step === "tools" && !seen("plan")) return;
    setTip(step);
    mark(step);
  }, [step, prologue]);

  useEffect(() => {
    if (!tip) return;
    const t = setTimeout(() => setTip(null), 12000);
    return () => clearTimeout(t);
  }, [tip]);

  return (
    <>
      {prologue && <Guide />}
      <AnimatePresence>
        {tip && (
          <motion.button
            key={tip}
            onClick={() => setTip(null)}
            initial={{ y: -16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -10, opacity: 0 }}
            className="pointer-events-auto fixed top-24 left-1/2 z-50 w-[min(30rem,92vw)] -translate-x-1/2 rounded-2xl border border-[#ffc98a]/50 bg-ink/95 px-4 py-3 text-left shadow-[0_20px_50px_-20px_#000] backdrop-blur"
          >
            <span className="eyebrow block text-[#ffc98a]">Tip</span>
            <span className="mt-1 block text-base text-mist">{TIPS[tip]}</span>
            <span className="mt-1 block text-xs text-mist-dim">Tap to close</span>
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}

/** What the prologue teaches now, and which real control it points at. One new idea per job. */
function guideFor(s: State): { target: string; text: string } | null {
  const p = s.prompt?.kind;
  if (p === "choice") return s.job === 0 ? { target: "decision", text: "The radio! Pick one before the timer runs out. Safer means less loot." } : null;
  if (p === "game") return s.job === 0 ? { target: "game", text: "Your turn: do the hands-on part yourself. Do it well and you bring home more loot." } : null;
  if (p === "route") return { target: "route", text: "Police! Pick a way out. A driver at the wheel makes every route safer." };
  if (s.busy) return null;
  if (s.status === "scout") return s.job === 0 ? { target: "scout-case", text: `${W.scout} first. Tap "Case the place": it's free, and you'll see what's coming.` } : null;
  if (s.status === "aftermath" && s.after) {
    if (s.after.index === 0 && s.after.rumour) return { target: "rumour", text: `${W.rumour}: a free clue after every job. Usually right, not always. Read it, then tap Back to the hideout.` };
    if (s.after.index === 0) return { target: "after-next", text: "Read what happened, then tap here. If the police come, look at who was on the crew." };
    if (s.after.tipped && !s.after.job.forced) return { target: "after-next", text: "Police! The snitch was probably on that crew. Remember who went." };
    return null;
  }
  if (s.status !== "plan") return null;
  const n = need(s.tool, s.chapter, s.job);
  if (s.tool === "team" && s.job === 2 && s.favors > 0)
    return { target: "tool-tail", text: `New: ${W.tail}. Tap it, then tap the one you don't trust. Only you will see what your follow finds.` };
  if (s.tool === "tail") return s.selected.length < 1 ? { target: "crew", text: "Tap the person you want followed." } : { target: "go", text: "Now tap Follow them." };
  if (s.tool !== "team") return null;
  if (s.job === 2 && s.log.some((e) => e.kind === "tail") && s.selected.length === 0)
    return { target: "tool-accuse", text: `Think you know who's talking? ${W.accuse} them: right doubles your loot, wrong raises your Wanted level. Or just pick the crew.` };
  if (s.job > 0 && s.selected.length === 0) return null;
  if (s.selected.length < n) return { target: "crew", text: `Tap ${n - s.selected.length} more ${n - s.selected.length === 1 ? "person" : "people"} to fill the seats. A cyan seat means the right skill.` };
  return { target: "go", text: "Crew ready. Tap Send the crew." };
}

type Box = { x: number; y: number; w: number; h: number };

/** A pulsing ring on the real control, with Ash's instruction beside it. Never blocks a tap. */
function Guide() {
  // a string, so the selector result is stable between renders
  const key = useSnitch((s) => {
    const g = guideFor(s);
    return g ? `${g.target}\n${g.text}` : "";
  });
  const [target, text] = key ? key.split("\n") : [undefined, undefined];
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    setBox(null);
    if (!target) return;
    let raf = 0;
    let last = "";
    const find = () => {
      const el = document.querySelector<HTMLElement>(`[data-guide="${target}"]`);
      const r = el?.getBoundingClientRect();
      const next = r && r.width > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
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

  if (!key || !box) return null;
  const vh = window.innerHeight;
  const vw = window.innerWidth;
  // above the target when there is room, so the bubble never hides the next choice down
  const below = box.y < 170 || (box.y < 300 && box.y + box.h + 140 < vh);
  const width = Math.min(340, vw - 24);
  const left = Math.max(12, Math.min(vw - width - 12, box.x + box.w / 2 - width / 2));
  const pad = 6;
  return (
    <div className="pointer-events-none fixed inset-0 z-[60]" aria-live="polite">
      <motion.div
        key={target}
        className="absolute rounded-2xl border-[3px] border-[#ffc98a] shadow-[0_0_0_4px_rgb(255_201_138/0.25),0_0_30px_rgb(255_201_138/0.6)]"
        style={{ left: box.x - pad, top: box.y - pad, width: box.w + pad * 2, height: box.h + pad * 2 }}
        animate={{ opacity: [1, 0.45, 1] }}
        transition={{ repeat: Infinity, duration: 1.4 }}
      />
      <motion.div
        key={text}
        initial={{ opacity: 0, y: below ? -8 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="absolute rounded-2xl border border-[#ffc98a]/60 bg-ink/95 px-4 py-3 shadow-[0_20px_50px_-20px_#000]"
        style={{ left, width, top: below ? Math.min(vh - 140, box.y + box.h + 16) : vw >= 640 ? Math.max(120, box.y - 116) : Math.max(150, Math.min(box.y - 130, vh * 0.3)) }}
      >
        <span className="eyebrow block text-[#ffc98a]">Ash · tutorial</span>
        <span className="mt-1 block text-[1.0625rem] leading-snug text-mist">{text}</span>
      </motion.div>
    </div>
  );
}
