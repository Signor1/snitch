import clsx from "clsx";
import { Check, LoaderCircle, ShieldCheck, ShieldX, X } from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Address } from "viem";
import { short, txLink } from "../chain/record";
import { NOBODY, SOURCE, STEPS, verifyRun, type Step, type StepId, type Verdict } from "../chain/verify";
import type { Wallet } from "../chain/wallet";
import { CHAPTERS, castOf } from "../game/data";
import { audio } from "../fx/audio";
import { money } from "../components/ui";

const COPY: Record<StepId, { title: string; body: string; code?: string }> = {
  draw: { title: "Snitch drawn on-chain", body: "The contract rolled it with encrypted randomness.", code: `${SOURCE}#L314` },
  sealed: { title: "Sealed while you played", body: "Every move came after the draw, before the reveal." },
  opened: { title: "Opened when you walked away", body: "Only then could anyone decrypt it." },
  kms: { title: "Zama's key holders signed it", body: "Checked just now by Zama's verifier contract, from this browser." },
  recorded: { title: "The score matches the proof", body: "The settled record holds the same values." },
};

function Mark({ state }: { state: Step["state"] }) {
  if (state === "ok")
    return (
      <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 22 }} className="grid size-7 place-items-center rounded-full bg-cyan text-ink">
        <Check className="size-4" strokeWidth={3} aria-hidden />
      </motion.span>
    );
  if (state === "fail")
    return (
      <span className="grid size-7 place-items-center rounded-full bg-heat text-ink">
        <X className="size-4" strokeWidth={3} aria-hidden />
      </span>
    );
  if (state === "run") return <LoaderCircle className="size-7 text-cyan motion-safe:animate-spin" aria-hidden />;
  return <span className="block size-7 rounded-full border-2 border-line" aria-hidden />;
}

/** The five checks, run live. Works for any player and run, with or without a wallet. */
export function ProofCheck({ player, run, wallet }: { player: Address; run?: number; wallet?: Wallet }) {
  const [steps, setSteps] = useState<Record<StepId, Step>>(() => Object.fromEntries(STEPS.map((id) => [id, { id, state: "wait" }])) as Record<StepId, Step>);
  const [verdict, setVerdict] = useState<Verdict>();
  const [error, setError] = useState<string>();
  const token = useRef(0);

  const go = useCallback(() => {
    const my = ++token.current;
    setVerdict(undefined);
    setError(undefined);
    setSteps(Object.fromEntries(STEPS.map((id) => [id, { id, state: "wait" }])) as Record<StepId, Step>);
    verifyRun(player, run, (s) => my === token.current && setSteps((all) => ({ ...all, [s.id]: s })), wallet)
      .then((v) => {
        if (my !== token.current) return;
        setVerdict(v);
        if (v.ok) audio.star(2);
      })
      .catch((e: Error) => my === token.current && setError(e.message.includes("timed out") ? "The network didn't answer. Try again." : "Couldn't read this run. Try again."));
  }, [player, run, wallet]);

  useEffect(() => {
    go();
    return () => void token.current++;
  }, [go]);

  const chapter = CHAPTERS.find((c) => c.id === verdict?.chapter);
  const cast = chapter ? castOf(chapter) : [];
  const r = verdict?.reveal;
  const who = !r ? "" : r.snitch === NOBODY ? "Nobody at the table was the snitch." : r.second !== NOBODY ? `${cast[r.snitch]?.name ?? `Seat ${r.snitch + 1}`} and ${cast[r.second]?.name ?? `seat ${r.second + 1}`} were the snitches.` : `${cast[r.snitch]?.name ?? `Seat ${r.snitch + 1}`} was the snitch.`;
  const done = !!verdict || !!error;

  return (
    <div>
      <ol className="space-y-1" aria-live="polite">
        {STEPS.map((id, i) => {
          const s = steps[id];
          const c = COPY[id];
          return (
            <li key={id} className={clsx("flex gap-3.5 rounded-md px-1 py-2.5 transition-opacity", s.state === "wait" && "opacity-45")}>
              <div className="flex flex-col items-center">
                <Mark state={s.state} />
                {i < STEPS.length - 1 && <span className={clsx("mt-1 w-px flex-1", s.state === "ok" ? "bg-cyan/60" : "bg-line")} />}
              </div>
              <div className="min-w-0 flex-1 pb-1">
                <p className="display-soft text-base text-mist">{c.title}</p>
                <p className="text-sm text-mist-dim">{s.state === "fail" ? <span className="text-heat">{s.detail}</span> : c.body}</p>
                {s.state === "ok" && (s.detail || s.tx || c.code) && (
                  <p className="num mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-mist-faint">
                    {s.detail && <span>{s.detail}</span>}
                    {s.tx && (
                      <a href={txLink(s.tx)} target="_blank" rel="noreferrer" className="text-cyan hover:underline">
                        tx {short(s.tx)}
                      </a>
                    )}
                    {c.code && (
                      <a href={c.code} target="_blank" rel="noreferrer" className="text-cyan hover:underline">
                        the code
                      </a>
                    )}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {done && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={clsx("mt-4 flex items-start gap-3 rounded-lg border p-4", verdict?.ok ? "border-cyan/50 bg-cyan/[0.07]" : "border-heat/50 bg-heat/[0.07]")} role="status">
          {verdict?.ok ? <ShieldCheck className="mt-0.5 size-6 shrink-0 text-cyan" aria-hidden /> : <ShieldX className="mt-0.5 size-6 shrink-0 text-heat" aria-hidden />}
          <div className="min-w-0 flex-1">
            <p className="display-soft text-lg text-mist">{verdict?.ok ? "Verified. Nobody could have changed it." : steps.draw.state === "fail" ? "No such run." : error ? "Couldn't check right now." : "Not verified."}</p>
            {verdict?.ok && r && (
              <p className="text-sm text-mist-dim">
                {who} Paid {money(r.payout)}.
              </p>
            )}
            {error && <p className="text-sm text-mist-dim">{error}</p>}
            {!verdict?.ok && (
              <button onClick={go} className="mt-2 text-sm text-cyan underline-offset-2 hover:underline">
                Check again
              </button>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}
