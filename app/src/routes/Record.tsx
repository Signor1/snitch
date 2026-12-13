import clsx from "clsx";
import { ShieldCheck, Star } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import type { Address } from "viem";
import { Ritual, Stars, TopBar, money } from "../components/ui";
import { droppedRuns, isNobody, runCounters, settledRuns, short, standings, txLink, type SettledRun, type Standing } from "../chain/record";
import { useChain } from "../chain/store";
import { CHAPTERS, MODES, castOf } from "../game/data";
import { useSceneAudio } from "../hooks/useSceneAudio";

/** /record is the leaderboard; /record/:address lists one player's settled runs. */
export default function Record() {
  const who = useParams().address as Address | undefined;
  const mine = useChain((s) => s.wallet?.address);
  // Tagged with the address so switching pages shows the loader, not stale rows.
  const [data, setData] = useState<{ who?: string; runs?: SettledRun[]; error?: boolean }>({ who: "-" });
  useSceneAudio("city");

  useEffect(() => {
    let live = true;
    settledRuns(who)
      .then((r) => live && setData({ who, runs: r }))
      .catch(() => live && setData({ who, error: true }));
    return () => {
      live = false;
    };
  }, [who]);
  const current = data.who === who;
  const runs = current ? data.runs : undefined;
  const error = current && !!data.error;

  return (
    <div className="relative min-h-[100dvh]">
      <div className="pointer-events-none fixed inset-0 bg-ink/85" />
      <TopBar />
      <main className="pointer-events-auto relative mx-auto w-full max-w-4xl px-5 pb-16 sm:px-8">
        <p className="eyebrow text-mist-dim">The record · Ethereum Sepolia</p>
        <h1 className="display mt-2 text-[2.4rem] text-mist sm:text-5xl">{who ? `${who.toLowerCase() === mine?.toLowerCase() ? "Your" : short(who) + "'s"} runs` : "Who got rich."}</h1>
        <p className="mt-3 max-w-2xl text-mist-dim">
          Every number here was written by the contract after it checked Zama's decryption proof of the reveal. Nobody can edit it, the developer included. {who ? "Each run links to its settle transaction." : "Score: the best payout on each chapter, added up."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          {who && (
            <Link to="/record" className="rounded-md bg-white/[0.06] px-4 py-1.5 text-mist hover:bg-white/[0.1]">
              Leaderboard
            </Link>
          )}
          {mine && who?.toLowerCase() !== mine.toLowerCase() && (
            <Link to={`/record/${mine}`} className="rounded-md bg-white/[0.06] px-4 py-1.5 text-mist hover:bg-white/[0.1]">
              My runs
            </Link>
          )}
        </div>

        <div className="mt-8">
          {error ? (
            <p className="text-sm text-heat">The network didn't answer. Try again in a moment.</p>
          ) : !runs ? (
            <div className="flex justify-center py-10">
              <Ritual phase="sending" label="Reading the record from Sepolia" />
            </div>
          ) : who ? (
            <Runs runs={runs} />
          ) : (
            <Board rows={standings(runs)} mine={mine} />
          )}
        </div>
      </main>
    </div>
  );
}

function Board({ rows, mine }: { rows: Standing[]; mine?: string }) {
  // runs started but never settled: restarting to re-roll the snitch shows up here
  const [dropped, setDropped] = useState<Map<string, number>>();
  const key = rows.map((r) => r.player).join();
  useEffect(() => {
    let live = true;
    runCounters(rows.slice(0, 50).map((r) => r.player))
      .then((c) => live && setDropped(new Map(rows.map((r) => [r.player.toLowerCase(), droppedRuns(c.get(r.player.toLowerCase())?.started ?? 0, r.runs, c.get(r.player.toLowerCase())?.stage ?? 0)]))))
      .catch(() => {});
    return () => void (live = false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!rows.length) return <p className="text-sm text-mist-dim">Nobody has settled a run yet. Be the first.</p>;
  return (
    <ol className="divide-y divide-white/[0.06] overflow-hidden rounded-lg bg-ink-raised/95">
      {rows.slice(0, 50).map((r, i) => (
        <motion.li key={r.player} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }}>
          <Link to={`/record/${r.player}`} className={clsx("flex min-h-14 items-center gap-3 px-5 py-4 transition-colors hover:bg-white/[0.05] sm:gap-4", r.player.toLowerCase() === mine?.toLowerCase() && "bg-cyan/[0.08]")}>
            <span className={clsx("num w-6 text-lg tabular-nums", i < 3 ? "text-cyan" : "text-mist-faint")}>{i + 1}</span>
            <span className="min-w-0 flex-1 truncate font-semibold text-mist tabular-nums">{short(r.player)}{r.player.toLowerCase() === mine?.toLowerCase() && <span className="eyebrow ml-2 text-cyan">You</span>}</span>
            <span className="hidden text-sm text-mist-dim sm:block">
              {r.runs} settled
              {!!dropped?.get(r.player.toLowerCase()) && <span className="text-mist-faint"> · {dropped.get(r.player.toLowerCase())} dropped</span>}
            </span>
            <span className="inline-flex items-center gap-1 text-sm text-mist-dim tabular-nums">
              <Star className="size-3.5 fill-current" aria-label="stars" />
              {r.stars}
            </span>
            <span className="num text-right text-lg text-mist">{money(r.score)}</span>
          </Link>
        </motion.li>
      ))}
    </ol>
  );
}

function Runs({ runs }: { runs: SettledRun[] }) {
  if (!runs.length) return <p className="text-sm text-mist-dim">No settled runs for this address yet.</p>;
  return (
    <ul className="space-y-2.5">
      {runs.map((r) => {
        const c = CHAPTERS.find((x) => x.id === r.chapter);
        const cast = c ? castOf(c) : [];
        const name = (s: number) => cast[s]?.name ?? `seat ${s + 1}`;
        const who = isNobody(r.snitch) ? "Nobody at the table: the tips came from outside" : isNobody(r.second) ? `The snitch was ${name(r.snitch)}` : `The snitches were ${name(r.snitch)} and ${name(r.second)}`;
        return (
          <li key={r.tx} className="panel rounded-lg p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="display-soft text-lg text-mist">
                {c ? `Chapter ${c.id} · ${c.name}` : `Chapter ${r.chapter}`} <span className="eyebrow ml-1 text-mist-faint">{MODES[r.difficulty]?.name}</span>
              </p>
              <Stars n={r.stars} />
            </div>
            <p className="mt-1 text-sm text-mist-dim">
              {who}. {r.heat >= 3 ? "Busted: the loot was lost." : `Loot ${money(r.bag)}, paid ${money(r.payout)}.`}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              <Link to={`/verify/${r.player}/${r.run}`} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-cyan/[0.12] px-3 text-sm font-semibold text-cyan hover:bg-cyan/[0.2]">
                <ShieldCheck className="size-4" aria-hidden />
                Check it yourself
              </Link>
              <a href={txLink(r.tx)} target="_blank" rel="noreferrer" className="num text-sm text-mist-dim hover:text-cyan hover:underline">
                Settled with proof · {short(r.tx)}
              </a>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
