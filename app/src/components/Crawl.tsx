import clsx from "clsx";
import { Sealed } from "./ui";
import { motion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useProfile } from "../settings/store";

export interface CrawlPart {
  heading?: string;
  body: string;
  /** One plain line about who can see this part. */
  lock?: string;
  tone?: "cyan" | "violet" | "heat" | "gold";
}

// Headings stay in the text colour; only danger gets its own.
const TONE = { cyan: "text-mist", violet: "text-mist", heat: "text-heat", gold: "text-mist" } as const;
/** Pixels per second. Holding a finger or space goes five times faster. */
const SPEED = 38;
const FAST = 5;

const reduced = () => typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("calm"));

/**
 * A dialog box whose text rises from the bottom and scrolls up, like credits.
 * Hold (or press space) to speed up, Skip to jump to the end. With reduced motion it pages instead.
 * `children` (the buttons) show once the last line is in view.
 */
export function Crawl({ eyebrow, title, parts, children, className, onEnd }: { eyebrow?: ReactNode; title?: ReactNode; parts: CrawlPart[]; children?: ReactNode; className?: string; onEnd?(): void }) {
  const calm = useProfile((s) => s.settings.reduceMotion) || reduced();
  const view = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);
  const [page, setPage] = useState(0);
  const y = useRef(0);
  const fast = useRef(false);
  const key = parts.map((p) => p.body).join("|");

  const finish = useCallback(() => {
    setDone(true);
    onEnd?.();
  }, [onEnd]);

  useEffect(() => {
    setDone(false);
    setPage(0);
  }, [key]);

  // Start below the box and roll up until the last line sits at the bottom.
  useLayoutEffect(() => {
    if (calm || done) return;
    const v = view.current;
    const b = body.current;
    if (!v || !b) return;
    y.current = v.clientHeight * 0.85;
    b.style.transform = `translate3d(0, ${y.current}px, 0)`;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const end = Math.min(0, v.clientHeight - b.scrollHeight - 8);
      y.current -= dt * SPEED * (fast.current ? FAST : 1);
      if (y.current <= end) {
        b.style.transform = "";
        v.scrollTop = v.scrollHeight;
        return finish();
      }
      b.style.transform = `translate3d(0, ${y.current}px, 0)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [calm, done, key, finish]);

  useEffect(() => {
    if (done) return;
    const down = (e: KeyboardEvent) => {
      if (e.key === " ") {
        e.preventDefault();
        if (calm) setPage((p) => (p + 1 >= parts.length ? (finish(), p) : p + 1));
        else fast.current = true;
      } else if (e.key === "Escape" || e.key === "Enter") {
        e.preventDefault();
        finish();
      }
    };
    const up = (e: KeyboardEvent) => e.key === " " && (fast.current = false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [done, calm, parts.length, finish]);

  const shown = calm && !done ? parts.slice(0, page + 1) : parts;

  return (
    <div className={clsx("panel relative w-full max-w-xl rounded-lg p-5 sm:p-7", className)} role="dialog" aria-label={typeof title === "string" ? title : "Story"}>
      {eyebrow && <p className="eyebrow text-mist-dim">{eyebrow}</p>}
      {title && <h2 className="display mt-1.5 text-[2rem] leading-none text-mist sm:text-5xl">{title}</h2>}
      <div
        ref={view}
        onPointerDown={() => (fast.current = true)}
        onPointerUp={() => (fast.current = false)}
        onPointerLeave={() => (fast.current = false)}
        onPointerCancel={() => (fast.current = false)}
        className={clsx("relative mt-4 h-[min(42dvh,22rem)] select-none [mask-image:linear-gradient(transparent,#000_12%,#000_86%,transparent)]", done || calm ? "overflow-y-auto overscroll-contain" : "overflow-hidden cursor-pointer")}
        aria-live="polite"
      >
        <div ref={body} className="space-y-5 pt-3 pb-6 will-change-transform">
          {shown.map((p, i) => (
            <motion.section key={i} initial={calm ? { opacity: 0 } : false} animate={{ opacity: 1 }}>
              {p.heading && <h3 className={clsx("display-soft text-xl sm:text-2xl", TONE[p.tone ?? "cyan"])}>{p.heading}</h3>}
              <p className="mt-1 text-lg leading-relaxed text-mist sm:text-xl">{p.body}</p>
              {p.lock && <Sealed text={p.lock} className="mt-2 rounded-md bg-cyan/[0.07] px-3 py-2 text-base leading-snug" />}
            </motion.section>
          ))}
        </div>
      </div>
      <div className="mt-4 flex min-h-12 items-center justify-center">
        {done ? (
          <motion.div className="w-full" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            {children}
          </motion.div>
        ) : calm ? (
          <div className="flex w-full gap-2">
            <button onClick={finish} className="h-12 flex-1 rounded-md bg-white/[0.06] text-base text-mist-dim hover:text-mist">
              Skip
            </button>
            <button autoFocus onClick={() => (page + 1 >= parts.length ? finish() : setPage(page + 1))} className="h-12 flex-[2] rounded-md bg-cyan text-base font-semibold text-ink">
              Next ▸
            </button>
          </div>
        ) : (
          <div className="flex w-full items-center justify-between gap-3">
            <p className="text-sm text-mist-dim">Hold the text or press space to speed up</p>
            <button onClick={finish} className="h-12 shrink-0 rounded-md bg-white/[0.06] px-6 text-base font-semibold text-mist hover:bg-white/[0.1]">
              Skip ▸
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
