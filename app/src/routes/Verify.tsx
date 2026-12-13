import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { isAddress, type Address } from "viem";
import { settledRuns, short } from "../chain/record";
import { useChain } from "../chain/store";
import { Ritual, TopBar } from "../components/ui";
import { useSceneAudio } from "../hooks/useSceneAudio";
import { ProofCheck } from "../hud/ProofCheck";

/** /verify/:address/:run: anyone can re-prove a settled run, no wallet needed. A link worth sharing. */
export default function Verify() {
  const { address = "", run: raw } = useParams();
  const run = raw && /^\d+$/.test(raw) ? Number(raw) : undefined;
  const wallet = useChain((s) => s.wallet);
  const [copied, setCopied] = useState(false);
  const [none, setNone] = useState(false);
  const nav = useNavigate();
  useSceneAudio("city");

  // /verify alone: a recent run anyone settled.
  useEffect(() => {
    if (address) return;
    let live = true;
    settledRuns()
      .then((runs) => {
        // the latest run that paid out shows the most; any settled run will do
        const pick = runs.find((x) => x.payout > 0) ?? runs[0];
        if (live) (pick ? nav(`/verify/${pick.player}/${pick.run}`, { replace: true }) : setNone(true));
      })
      .catch(() => live && setNone(true));
    return () => void (live = false);
  }, [address, nav]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* no clipboard: the address bar has it */
    }
  };

  return (
    <div className="relative min-h-[100dvh]">
      <div className="pointer-events-none fixed inset-0 bg-ink/85" />
      <TopBar />
      <main className="pointer-events-auto relative mx-auto w-full max-w-xl px-5 pb-16 sm:px-8">
        <p className="eyebrow text-mist-dim">Proof check · Ethereum Sepolia</p>
        <h1 className="display mt-2 text-[2.2rem] text-mist sm:text-5xl">Check it yourself.</h1>
        <p className="mt-3 text-mist-dim">
          {!address ? "Finding the latest run on Sepolia." : isAddress(address) ? `${short(address)}, run ${run ?? "latest"}.` : "That isn't a player address."} Your browser re-checks it from the chain. No wallet needed.
        </p>
        {!address && (
          <div className="flex justify-center py-10">{none ? <p className="text-sm text-mist-dim">No settled run found yet. Play one on Sepolia and come back.</p> : <Ritual phase="sending" label="Reading the record from Sepolia" />}</div>
        )}
        {isAddress(address) && (
          <div className="panel mt-6 rounded-lg p-5">
            <ProofCheck player={address as Address} run={run} wallet={wallet?.address.toLowerCase() === address.toLowerCase() ? wallet : undefined} />
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-2 text-sm">
          <button onClick={() => void copy()} className="rounded-md bg-white/[0.06] px-4 py-1.5 text-mist hover:bg-white/[0.1]">
            {copied ? "Link copied" : "Copy this link"}
          </button>
          {isAddress(address) && (
            <Link to={`/record/${address}`} className="rounded-md bg-white/[0.06] px-4 py-1.5 text-mist hover:bg-white/[0.1]">
              All their runs
            </Link>
          )}
          <Link to="/" className="rounded-md bg-cyan px-4 py-1.5 font-semibold text-ink">
            Play SNITCH
          </Link>
        </div>
      </main>
    </div>
  );
}
