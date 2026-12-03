import clsx from "clsx";
import { Lock, LockOpen, Volume2, VolumeX } from "lucide-react";
import { motion } from "motion/react";
import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Link } from "react-router";
import { Wordmark } from "../brand/Mark";
import { audio } from "../fx/audio";
import { haptics } from "../fx/haptics";
import { SettingsButton } from "../settings/SettingsPanel";

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: "cyan" | "mist" | "ghost" | "heat"; size?: "md" | "lg" };

export function Button({ kind = "mist", size = "md", className, onClick, children, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      onClick={(e) => {
        audio.unlock();
        audio.click();
        haptics.tap();
        onClick?.(e);
      }}
      className={clsx(
        "relative inline-flex select-none items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap transition-[background-color,color] duration-150 disabled:cursor-not-allowed disabled:opacity-40",
        size === "lg" ? "h-14 px-7 text-lg" : "h-11 px-5 text-base",
        kind === "cyan" && "bg-cyan text-ink hover:bg-cyan-hot",
        kind === "mist" && "bg-mist text-ink hover:bg-white",
        kind === "ghost" && "bg-white/[0.07] text-mist hover:bg-white/[0.12]",
        kind === "heat" && "bg-heat/15 text-heat hover:bg-heat/25",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function MuteButton() {
  const [muted, setMuted] = useState(audio.isMuted());
  return (
    <button
      onClick={() => {
        audio.setMuted(!muted);
        setMuted(!muted);
        if (muted) {
          audio.unlock();
          audio.click();
        }
      }}
      className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.07] text-mist-dim transition-colors hover:bg-white/[0.12] hover:text-mist"
      aria-label={muted ? "Turn sound on" : "Turn sound off"}
      aria-pressed={!muted}
    >
      {muted ? <VolumeX className="size-[18px]" aria-hidden /> : <Volume2 className="size-[18px]" aria-hidden />}
    </button>
  );
}

export function TopBar({ right }: { right?: ReactNode }) {
  return (
    <header className="pointer-events-auto relative z-20 mx-auto flex w-full max-w-7xl items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2 sm:px-8">
      <Link to="/" aria-label="SNITCH home">
        <Wordmark />
      </Link>
      <div className="flex items-center gap-2">
        {right ?? <SettingsButton />}
        <MuteButton />
      </div>
    </header>
  );
}

const PHASE_COPY: Record<string, string> = {
  signing: "Confirming",
  sending: "Sending the order",
  sealing: "Working in the dark",
  decrypting: "Word is coming back, for your eyes only",
};

export function Ritual({ phase, label }: { phase?: string; label?: string }) {
  if (!phase || phase === "done") return null;
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-3">
      <span className="text-sm text-mist">{label ?? PHASE_COPY[phase]}</span>
      <span className="relative h-[2px] w-44 overflow-hidden rounded-full bg-line">
        <motion.span
          className="absolute inset-y-0 w-1/3 rounded-full bg-cyan"
          animate={{ x: ["-100%", "300%"] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
        />
      </span>
    </div>
  );
}


export function Stars({ n, size = 14 }: { n: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${n} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
          <path
            d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"
            fill={i < n ? "#00e5ff" : "none"}
            stroke={i < n ? "#00e5ff" : "#5f5673"}
            strokeWidth="1.6"
          />
        </svg>
      ))}
    </span>
  );
}

/** A line about who can see what. A leading 🔒 or 🔓 in the copy becomes a drawn padlock. */
export function Sealed({ text, className }: { text: string; className?: string }) {
  const open = text.startsWith("🔓");
  const body = text.replace(/^[🔒🔓]\s*/u, "");
  return (
    <p className={clsx("flex gap-2.5 text-mist", className)}>
      {open ? <LockOpen className="mt-[0.2em] size-[1.05em] shrink-0 text-cyan" aria-label="Unlocked" /> : <Lock className="mt-[0.2em] size-[1.05em] shrink-0 text-cyan" aria-label="Locked" />}
      <span>{body}</span>
    </p>
  );
}

export interface Option<T extends string | number> {
  id: T;
  label: string;
  /** A second, quieter line under the label. */
  sub?: string;
}

/** A row of mutually exclusive choices. Equal widths when `fill`, so long labels never push it off screen. */
export function Segmented<T extends string | number>({ options, value, onChange, label, fill, size = "md" }: { options: Option<T>[]; value: T; onChange(v: T): void; label: string; fill?: boolean; size?: "sm" | "md" }) {
  return (
    <div role="radiogroup" aria-label={label} className={clsx("gap-1 rounded-md bg-white/[0.06] p-1", fill ? "grid w-full" : "inline-flex")} style={fill ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={String(o.id)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => {
              audio.unlock();
              audio.click();
              onChange(o.id);
            }}
            className={clsx(
              "flex min-w-0 flex-col items-center justify-center rounded px-3 text-center font-semibold transition-colors",
              o.sub ? "min-h-14 py-1.5" : size === "sm" ? "h-8 text-sm" : "h-10",
              on ? "bg-mist text-ink" : "text-mist-dim hover:bg-white/[0.06] hover:text-mist",
            )}
          >
            <span className="truncate">{o.label}</span>
            {o.sub && <span className={clsx("truncate text-sm font-normal", on ? "text-ink/70" : "text-mist-faint")}>{o.sub}</span>}
          </button>
        );
      })}
    </div>
  );
}

export const money = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
