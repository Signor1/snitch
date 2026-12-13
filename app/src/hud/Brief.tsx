import { motion } from "motion/react";
import { useMemo } from "react";
import { Crawl } from "../components/Crawl";
import { Button, Ritual } from "../components/ui";
import { useSnitch } from "../game/store";
import { useChain } from "../chain/store";
import { roomHost } from "../rooms/store";
import { briefParts, markHowTo, sawHowTo } from "../story/crawl";
import { DIFFICULTY_PLAIN } from "../game/words";

export function Brief() {
  const chapter = useSnitch((s) => s.chapter)!;
  const sealed = useSnitch((s) => s.sealed);
  const phase = useSnitch((s) => s.phase);
  const begin = useSnitch((s) => s.begin);

  const error = useSnitch((s) => s.error);
  const onChain = useSnitch((s) => s.onChain);
  const start = useSnitch((s) => s.start);
  const open = useSnitch((s) => s.resumable);
  const busy = useSnitch((s) => s.busy);
  const pickUp = useSnitch((s) => s.pickUp);
  const startOver = useSnitch((s) => s.startOver);
  const favors = useSnitch((s) => s.favors);
  const mode = useSnitch((s) => s.mode);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  // the long how-to plays once, the first time a story chapter starts (the prologue teaches by playing)
  const full = useMemo(() => !chapter.prologue && !sawHowTo(), [chapter.id]);
  const parts = useMemo(() => briefParts(chapter, mode, { onChain, room: roomHost.active(), fullHowTo: full, favors }), [chapter, mode, onChain, full, favors]);
  return (
    <motion.div className="overlay pointer-events-auto z-30 bg-ink/60 max-sm:items-end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="w-full max-w-xl" initial={{ y: 24, scale: 0.98 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 240, damping: 24 }}>
        <Crawl
          eyebrow={chapter.prologue ? "Prologue" : `Chapter ${chapter.id} · ${mode.name} (${DIFFICULTY_PLAIN[mode.id]}) · ${chapter.jobs.length} jobs · ${onChain ? "on-chain" : "practice"}`}
          title={chapter.name}
          parts={parts}
          onEnd={chapter.prologue ? undefined : markHowTo}
        >
        <div className="flex min-h-14 items-center justify-center">
          {error ? (
            <div className="w-full text-center">
              <p className="text-sm text-heat">{error}</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Button kind="cyan" onClick={() => start(chapter.id)}>
                  Try again
                </Button>
                <Button kind="ghost" onClick={() => (useChain.getState().setMode("practice"), start(chapter.id))}>
                  Practise instead
                </Button>
              </div>
            </div>
          ) : open && !busy ? (
            <div className="w-full">
              <p className="rounded-md border border-cyan/40 bg-cyan/5 px-3.5 py-2.5 text-sm text-mist">
                {open.stage === 2
                  ? "You walked away from this run, but the reveal never came through. It's waiting on-chain."
                  : `You have a run of this chapter still open on Sepolia: ${open.job >= chapter.jobs.length ? "every job done" : `job ${open.job + 1} of ${chapter.jobs.length} next`}. Pick it up where you left off, or start the chapter over.`}
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Button kind="cyan" autoFocus onClick={() => void pickUp()}>
                  {open.stage === 2 ? "See the reveal" : "Pick it up"}
                </Button>
                <Button kind="ghost" onClick={startOver}>
                  Start over
                </Button>
              </div>
            </div>
          ) : sealed ? (
            <Button kind="cyan" size="lg" className="w-full" autoFocus onClick={begin}>
              Start the first job
            </Button>
          ) : (
            <Ritual chain={onChain} phase={phase ?? "sending"} label={onChain && busy === "start" && !phase ? "Looking for your run on Sepolia." : open ? "Back to the table. Unlocking your loot and Wanted level, for your eyes only." : onChain ? "Sealing the crew on Sepolia. The snitch is picked on-chain, encrypted. Nobody can see who." : "Practice table: picking the snitch in your browser. Nobody can see who."} />
          )}
        </div>
        </Crawl>
      </motion.div>
    </motion.div>
  );
}
