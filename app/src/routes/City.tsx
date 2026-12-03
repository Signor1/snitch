import clsx from "clsx";
import { motion } from "motion/react";
import { useNavigate } from "react-router";
import { Lock, Pin } from "lucide-react";
import { money, Segmented, Stars, TopBar } from "../components/ui";
import { audio } from "../fx/audio";
import { CHAPTERS, MODES, totalTake } from "../game/data";
import { totalRep, useSnitch } from "../game/store";
import { useSceneAudio } from "../hooks/useSceneAudio";
import { FILES } from "../story/evidence";
import { ChainPanel } from "../chain/ChainPanel";
import { useChain } from "../chain/store";
import { ON_CHAIN } from "../game/store";
import { BOSS_LOOKS, CREW_TAGS, useProfile } from "../settings/store";
import { DIFFICULTY_PLAIN } from "../game/words";

export default function City() {
  const nav = useNavigate();
  const progress = useSnitch((s) => s.progress);
  const difficulty = useSnitch((s) => s.difficulty);
  const setDifficulty = useSnitch((s) => s.setDifficulty);
  const me = useProfile((s) => s.identity);
  const evidence = useSnitch((s) => s.evidence.length);
  const chainMode = useChain((s) => s.mode);
  const chainStars = useChain((s) => s.stars);
  useSceneAudio("city");
  const unlocked = (id: number) => id <= 1 || (progress[id - 1]?.stars ?? 0) > 0;

  return (
    <div className="relative min-h-dvh">
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(90deg,rgb(5_5_5/0.95)_0%,rgb(5_5_5/0.8)_48%,transparent_76%)] max-lg:bg-ink/80" />
      <TopBar right={<span className="num rounded-md bg-white/[0.06] px-3 py-1.5 text-sm text-cyan">{money(totalRep(progress))}</span>} />
      <main className="relative mx-auto w-full max-w-7xl px-5 pb-16 sm:px-8">
        <div className="max-w-2xl">
          <p className="eyebrow text-mist-dim">Port Solace · after dark</p>
          {me && (
            <button onClick={() => nav("/identity")} className="mt-3 flex items-center gap-3 rounded-md bg-white/[0.06] py-1.5 pr-4 pl-1.5 text-left hover:bg-white/[0.1]">
              <img src={BOSS_LOOKS[me.look].photo} alt="" width={40} height={40} className="h-10 w-10 rounded-full border-2 object-cover object-top" style={{ borderColor: CREW_TAGS[me.tag].color }} />
              <span>
                <span className="block text-sm font-semibold leading-tight text-mist">{me.boss} · {BOSS_LOOKS[me.look].name}</span>
                <span className="block text-sm leading-tight text-mist-dim">{me.crew}</span>
              </span>
            </button>
          )}
          <h1 className="display mt-2 text-[2.7rem] text-mist sm:text-6xl">Pick a chapter.</h1>
          <p className="mt-2 text-base text-mist-dim">Play them in order. Win at least one star to open the next.</p>
          <button onClick={() => nav("/evidence")} className="mt-4 inline-flex min-h-11 items-center gap-2.5 rounded-md bg-white/[0.06] px-4 py-2 text-base font-semibold text-mist transition-colors hover:bg-white/[0.1]">
            <Pin className="size-4 text-heat" aria-hidden />
            Clue board
            <span className="num font-normal text-mist-dim">
              {evidence}/{FILES.length}
            </span>
          </button>

          <div className="mt-6 max-w-md">
            <Segmented fill label="Difficulty" value={difficulty} onChange={setDifficulty} options={MODES.map((d) => ({ id: d.id, label: d.name, sub: DIFFICULTY_PLAIN[d.id] }))} />
            <p className="mt-2 text-base text-mist-dim">{MODES[difficulty].body}</p>
          </div>
          <ChainPanel />

          <ul className="mt-8 space-y-2">
            {CHAPTERS.map((c, i) => {
              // The contract has its own unlock rule: a star on the previous chapter, won on-chain.
              const onChain = chainMode === "chain" && ON_CHAIN.includes(c.id);
              const chainOpen = c.id <= 1 || (chainStars[c.id - 2] ?? 0) > 0;
              const open = c.open && unlocked(c.id) && (!onChain || chainOpen);
              const p = progress[c.id];
              return (
                <motion.li key={c.id} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }}>
                  <button
                    disabled={!open}
                    onClick={() => {
                      audio.unlock();
                      audio.click();
                      nav(`/run/${c.id}`);
                    }}
                    className={clsx("group flex w-full items-center gap-4 rounded-lg px-4 py-4 text-left transition-colors sm:px-5", open ? "bg-ink-raised/95 hover:bg-[#17121f]" : "cursor-not-allowed bg-ink-raised/60")}
                  >
                    <span className={clsx("display w-9 shrink-0 text-center text-3xl", open ? "text-cyan" : "text-mist-faint")} aria-hidden>
                      {c.prologue ? "P" : c.id}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="display-soft block text-lg text-mist">{c.name}</span>
                      <span className="mt-0.5 line-clamp-2 block text-sm text-mist-dim">{c.tagline}</span>
                      {c.open && open && (
                        <span className="mt-1 block text-sm text-mist-faint tabular-nums">
                          {c.prologue ? `${c.jobs.length} jobs` : `${c.cast.length} crew, ${c.jobs.length} jobs, up to ${money(totalTake(c) * 2)}`}
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1 text-right">
                      {!c.open ? (
                        <span className="text-sm text-mist-faint">Coming next</span>
                      ) : chainMode === "chain" && !ON_CHAIN.includes(c.id) ? (
                        <span className="text-sm text-mist-faint">Practice only</span>
                      ) : onChain && !chainOpen && unlocked(c.id) ? (
                        <span className="block max-w-28 text-sm text-mist-faint">Win chapter {c.id - 1} on-chain</span>
                      ) : !open ? (
                        <Lock className="size-4 text-mist-faint" aria-label="Locked" />
                      ) : (
                        <Stars n={p?.stars ?? 0} size={16} />
                      )}
                      {p?.best ? <span className="num text-sm text-cyan">{money(p.best)}</span> : null}
                    </span>
                  </button>
                </motion.li>
              );
            })}
          </ul>
        </div>
      </main>
    </div>
  );
}
