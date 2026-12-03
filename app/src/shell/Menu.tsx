import clsx from "clsx";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { audio } from "../fx/audio";
import { useBoot } from "./Boot";
import { useFilm } from "./film";

export interface MenuItem {
  label: string;
  hint: string;
  tag?: string;
  disabled?: boolean;
  /** Smaller, after the main choices: places to visit rather than ways to play. */
  minor?: boolean;
  run(): void;
}

/** Arrow keys or W/S to move, Enter to choose. */
export function Menu({ items, onBack, size = "lg" }: { items: MenuItem[]; onBack?: () => void; size?: "lg" | "md" }) {
  const first = items.findIndex((i) => !i.disabled);
  const [at, setAt] = useState(first);

  useEffect(() => {
    const step = (d: number) => {
      setAt((cur) => {
        let n = cur;
        for (let k = 0; k < items.length; k++) {
          n = (n + d + items.length) % items.length;
          if (!items[n].disabled) break;
        }
        if (n !== cur) audio.select();
        return n;
      });
    };
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      // the key that leaves the title screen (and starts the intro) must not also pick a menu item
      if (!useBoot.getState().started || useFilm.getState().playing) return;
      if (e.key === "ArrowDown" || e.key === "s") step(1);
      else if (e.key === "ArrowUp" || e.key === "w") step(-1);
      else if (e.key === "Enter") {
        audio.click();
        items[at]?.run();
      } else if (e.key === "Escape") onBack?.();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [items, at, onBack]);

  const row = (it: MenuItem, i: number) => {
    const on = i === at;
    return (
      <motion.li key={it.label} role="none" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * i, ease: [0.22, 1, 0.36, 1] }}>
        <button
          role="menuitem"
          disabled={it.disabled}
          onMouseEnter={() => {
            if (!it.disabled && !on) {
              audio.select();
              setAt(i);
            }
          }}
          onFocus={() => !it.disabled && setAt(i)}
          onClick={() => {
            audio.unlock();
            audio.click();
            it.run();
          }}
          className={clsx(
            "group flex min-h-11 w-full items-center gap-3 text-left transition-[padding,color] duration-200",
            it.disabled ? "cursor-not-allowed text-mist-faint" : on ? "text-cyan" : it.minor ? "text-mist-dim hover:text-mist" : "text-mist hover:text-cyan-hot",
            !it.minor && on && "pl-3",
          )}
        >
          {!it.minor && <span className={clsx("h-[3px] bg-cyan transition-[width] duration-200", on && !it.disabled ? "w-6" : "-mr-3 w-0")} />}
          <span className={it.minor ? "text-lg font-semibold" : clsx("display", size === "lg" ? "text-[1.75rem] sm:text-[2.25rem]" : "text-2xl sm:text-3xl")}>{it.label}</span>
          {it.tag && <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-sm font-semibold text-mist-dim">{it.tag}</span>}
        </button>
      </motion.li>
    );
  };
  const major = items.map((it, i) => [it, i] as const).filter(([it]) => !it.minor);
  const minor = items.map((it, i) => [it, i] as const).filter(([it]) => it.minor);

  return (
    <div role="menu">
      <ul role="none" className="space-y-0.5">
        {major.map(([it, i]) => row(it, i))}
      </ul>
      {minor.length > 0 && (
        <ul role="none" className="mt-5 grid max-w-md grid-cols-2 gap-x-6 sm:mt-6">
          {minor.map(([it, i]) => row(it, i))}
        </ul>
      )}
      <p className="mt-5 min-h-12 max-w-md text-base text-mist-dim" aria-live="polite">
        {items[at]?.hint}
      </p>
    </div>
  );
}

export function Hints({ back }: { back?: boolean }) {
  const K = ({ children }: { children: React.ReactNode }) => <kbd className="num rounded bg-white/[0.06] px-1.5 py-0.5 text-xs text-mist">{children}</kbd>;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-mist-dim max-sm:hidden">
      <span>
        <K>↑</K> <K>↓</K> Move
      </span>
      <span>
        <K>Enter</K> Select
      </span>
      {back && (
        <span>
          <K>Esc</K> Back
        </span>
      )}
    </div>
  );
}
