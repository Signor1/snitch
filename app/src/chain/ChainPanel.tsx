import { useEffect, useState } from "react";
import clsx from "clsx";
import { Lock, Zap } from "lucide-react";
import { Button } from "../components/ui";
import { audio } from "../fx/audio";
import { sponsorshipReady } from "./sponsored";
import { exportGameKey } from "./wallet";
import { useChain } from "./store";

const PLACES = [
  { id: "chain", label: "On Sepolia", sub: "Snitch sealed on-chain by FHE. Gasless." },
  { id: "practice", label: "Practice", sub: "Instant, in your browser. Nothing recorded." },
] as const;

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export function ChainPanel() {
  const c = useChain();
  const [showKey, setShowKey] = useState(false);
  useEffect(() => {
    if (c.wallet) void c.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.wallet?.address]);

  return (
    <div className="mt-6">
      <div role="radiogroup" aria-label="Where to play" className="grid max-w-md grid-cols-2 gap-2">
        {PLACES.map((p) => {
          const on = c.mode === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => (audio.unlock(), audio.click(), c.setMode(p.id))}
              className={clsx(
                "relative flex min-h-[5.5rem] flex-col items-start rounded-lg border p-3.5 text-left transition-colors",
                on ? (p.id === "chain" ? "border-cyan bg-cyan/[0.1]" : "border-mist/60 bg-white/[0.08]") : "border-line bg-white/[0.03] hover:bg-white/[0.07]",
              )}
            >
              <span className="flex items-center gap-1.5">
                {p.id === "chain" ? <Lock className={clsx("size-4", on ? "text-cyan" : "text-mist-dim")} aria-hidden /> : <Zap className="size-4 text-mist-dim" aria-hidden />}
                <span className="display-soft text-base text-mist">{p.label}</span>
              </span>
              <span className="mt-1 text-sm leading-snug text-mist-dim">{p.sub}</span>
              {p.id === "chain" && <span className="eyebrow absolute -top-2.5 right-2.5 rounded bg-cyan px-1.5 py-0.5 text-[0.7rem] text-ink">The real game</span>}
            </button>
          );
        })}
      </div>

      {c.mode === "chain" &&
        (c.wallet ? (
          <div className="panel mt-3 flex flex-wrap items-center gap-3 rounded-lg p-3.5">
            <div className="min-w-0 flex-1">
              <p className="eyebrow text-mist-faint">{c.wallet.kind === "game" ? "Game wallet · gasless" : "Your wallet"}</p>
              <a className="num text-cyan hover:underline" href={`https://sepolia.etherscan.io/address/${c.wallet.address}`} target="_blank" rel="noreferrer">
                {short(c.wallet.address)}
              </a>
              {c.wallet.kind === "own" && <span className="num ml-2 text-sm text-mist-dim">{c.balance ? `${Number(c.balance).toFixed(4)} test ETH` : "…"}</span>}
              {c.wallet.kind === "game" && !sponsorshipReady() && <p className="mt-1 text-sm text-heat">Gasless play isn't switched on for this site yet.</p>}
            </div>
            {c.wallet.kind === "game" && (
              <>
                <Button kind="ghost" onClick={() => setShowKey((x) => !x)}>
                  {showKey ? "Hide key" : "Export key"}
                </Button>
              </>
            )}
            {showKey && (
              <p className="num w-full break-all rounded-md border border-heat/50 bg-heat/10 p-2.5 text-sm text-mist">
                {exportGameKey()}
                <span className="mt-1 block font-sans text-mist-dim">This key controls your game wallet (test ETH only). Don't share it.</span>
              </p>
            )}
          </div>
        ) : (
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            <button onClick={() => void c.connect("game")} disabled={c.connecting} className="panel rounded-lg border border-cyan/60 p-4 text-left hover:bg-cyan/[0.08]">
              <span className="display-soft block text-lg text-cyan">{c.connecting ? "Setting up…" : "Play now →"}</span>
              <span className="mt-1 block text-sm text-mist-dim">No wallet, no ETH needed. You get a game wallet, and every move is gasless.</span>
            </button>
            <button onClick={() => void c.connect("own")} disabled={c.connecting} className="panel rounded-lg p-4 text-left hover:bg-white/[0.1]">
              <span className="display-soft block text-lg text-mist">Use my wallet</span>
              <span className="mt-1 block text-sm text-mist-dim">MetaMask or similar, on Sepolia. You approve each move and pay your own gas.</span>
            </button>
            {c.error && <p className="text-sm text-heat sm:col-span-2">{c.error}</p>}
          </div>
        ))}
    </div>
  );
}
