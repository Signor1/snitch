import clsx from "clsx";
import { Check, Lock, Star } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Button, Ritual, TopBar } from "../components/ui";
import { useChain } from "../chain/store";
import { buyPass, claimItem, dollarBalance, dollars, getTestDollars, passState, shopReady, wardrobe, type Item, type PassState } from "../chain/shop";
import type { Phase } from "../game/engine";
import { audio } from "../fx/audio";
import { useSceneAudio } from "../hooks/useSceneAudio";

export default function Shop() {
  const c = useChain();
  const w = c.wallet;
  const [cash, setCash] = useState<number>();
  const [pass, setPass] = useState<PassState>();
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState<{ what: string; phase?: Phase }>();
  const [note, setNote] = useState<{ tone: "good" | "bad"; text: string }>();
  useSceneAudio("city");
  const stars = c.stars.reduce((a, b) => a + b, 0);

  useEffect(() => {
    if (!w && !c.connecting) void c.connect("game");
  }, [w, c]);

  // `tick` bumps after a purchase or claim to refetch.
  const [tick, setTick] = useState(0);
  const refresh = c.refresh;
  useEffect(() => {
    if (!w) return;
    let live = true;
    Promise.all([passState(w), wardrobe(w), refresh()])
      .then(([p, it]) => {
        if (!live) return;
        setPass(p);
        setItems(it);
      })
      .catch((e) => import.meta.env.DEV && console.warn("[shop]", e));
    return () => {
      live = false;
    };
  }, [w, refresh, tick]);
  const load = () => setTick((t) => t + 1);

  const run = async (what: string, f: (on: (p: Phase) => void) => Promise<unknown>, done: string) => {
    if (!w || busy) return;
    setNote(undefined);
    setBusy({ what });
    try {
      await f((phase) => setBusy({ what, phase }));
      audio.select();
      setNote({ tone: "good", text: done });
    } catch (e) {
      if (import.meta.env.DEV) console.error("[shop]", e);
      audio.error();
      setNote({ tone: "bad", text: plain(e as Error) });
    }
    setBusy(undefined);
    load();
  };

  if (!shopReady()) return null;

  return (
    <div className="relative min-h-[100dvh]">
      <div className="pointer-events-none fixed inset-0 bg-ink/85 lg:bg-[linear-gradient(90deg,rgb(5_5_5/0.95)_0%,rgb(5_5_5/0.85)_55%,rgb(5_5_5/0.45)_100%)]" />
      <TopBar />
      <main className="pointer-events-auto relative mx-auto w-full max-w-5xl px-5 pb-16 sm:px-8">
        <p className="eyebrow text-mist-dim">The shop · Ethereum Sepolia</p>
        <h1 className="display mt-2 text-[2.6rem] text-mist sm:text-6xl">Paid in the dark.</h1>
        <p className="mt-3 max-w-2xl text-mist-dim">
          Prices are public. Balances aren't. You pay in a confidential dollar: the contract learns only whether the full price arrived, never what's in your wallet. Test money only.
        </p>

        {(busy || note) && (
          <div className="mt-5 flex min-h-12 items-center">
            {busy ? <Ritual chain phase={busy.phase ?? "sending"} label={busy.phase === "decrypting" ? "Checking the payment with Zama's proof" : busy.what} /> : note && <p className={clsx("text-sm", note.tone === "good" ? "text-cyan" : "text-heat")}>{note.text}</p>}
          </div>
        )}

        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="panel rounded-lg p-6 sm:p-7">
            <h2 className="eyebrow text-mist-dim">Your dollars</h2>
            <p className="num mt-2 text-4xl text-mist">{cash === undefined ? <span className="text-mist-faint" aria-label="Hidden">$•••.••</span> : dollars(cash)}</p>
            <p className="mt-1 text-sm text-mist-dim">Encrypted on-chain. Only you can read it.</p>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              <Button kind="ghost" disabled={!w || !!busy} onClick={() => void run("Decrypting your balance, for your eyes only", async () => w && setCash(await dollarBalance(w)), "That's your balance. Nobody else can see it.")}>
                Show balance
              </Button>
              <Button kind="mist" disabled={!w || !!busy} onClick={() => void run("Minting test dollars and wrapping them", (on) => getTestDollars(w!, undefined, on), "$20 of test dollars are in your wallet, encrypted.")}>
                Get $20 test money
              </Button>
            </div>
          </motion.section>

          <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 }} className="panel rounded-lg p-6 sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow text-mist-dim">Boss Pass · season {pass?.season ?? "…"}</p>
                <p className="display-soft mt-2 text-2xl text-mist">{pass?.has ? "You're the boss." : "Every chapter, every season."}</p>
              </div>
              <span className="num shrink-0 text-2xl text-cyan">{pass ? dollars(pass.price) : "…"}</span>
            </div>
            <p className="mt-2 text-sm text-mist-dim">An ERC-721 that is your boss identity: it can't be sold or moved. It pays for your gas for the season.</p>
            {pass?.has ? (
              <p className="mt-5 rounded-md border-l-[3px] border-cyan bg-white/[0.05] px-3.5 py-2.5 text-sm text-mist">Your pass is on-chain. Welcome back, boss.</p>
            ) : (
              <Button
                kind="cyan"
                size="lg"
                className="mt-5 w-full"
                disabled={!w || !!busy || !pass}
                onClick={() =>
                  void run(
                    pass?.pending ? "Finishing your order" : "Paying, confidentially",
                    async (on) => {
                      const ok = await buyPass(w!, on);
                      if (!ok) throw new Error("short");
                    },
                    "Paid in full. The pass is yours.",
                  )
                }
              >
                {pass?.pending ? "Finish the purchase" : "Buy the pass"}
              </Button>
            )}
          </motion.section>
        </div>

        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="display-soft text-2xl text-mist">The wardrobe</h2>
              <p className="text-base text-mist-dim">Earned, not bought.</p>
            </div>
            <p className="num text-sm text-mist-dim">{stars} stars won on-chain</p>
          </div>
          <p className="mt-1 max-w-2xl text-sm text-mist-dim">Each piece unlocks with stars your runs earned on Sepolia. Stars are only recorded after the contract checks the reveal's proof, so they can't be faked.</p>
          <ul className="mt-5 max-w-2xl divide-y divide-white/[0.06] overflow-hidden rounded-lg bg-ink-raised/95">
            {items.map((it) => {
              const ready = stars >= it.stars;
              return (
                <li key={it.id} className="flex min-h-16 items-center gap-4 px-5 py-4">
                  <span className="min-w-0 flex-1">
                    <span className="display-soft block text-lg text-mist">{it.name}</span>
                    <span className="flex items-center gap-1 text-sm text-mist-dim tabular-nums">
                      <Star className="size-3.5 fill-current" aria-hidden />
                      {it.stars}
                    </span>
                  </span>
                  {it.owned ? (
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-cyan">
                      <Check className="size-4" aria-hidden />
                      Yours
                    </span>
                  ) : ready ? (
                    <Button kind="mist" disabled={!!busy} onClick={() => void run(`Claiming the ${it.name.toLowerCase()}`, (on) => claimItem(w!, it.id, on), `The ${it.name.toLowerCase()} is yours.`)}>
                      Claim
                    </Button>
                  ) : (
                    <span className="flex items-center gap-1.5 text-sm text-mist-faint">
                      <Lock className="size-3.5" aria-hidden />
                      {it.stars - stars} more
                    </span>
                  )}
                </li>
              );
            })}
            {!items.length && <li className="px-4 py-3 text-sm text-mist-dim">Opening the wardrobe…</li>}
          </ul>
        </section>
      </main>
    </div>
  );
}

function plain(e: Error) {
  const m = e.message ?? "";
  if (m === "short") return "The payment didn't go through: not enough dollars. Nothing left your wallet. Get test money and try again.";
  if (/user rejected|denied/i.test(m)) return "You cancelled it in your wallet.";
  if (/insufficient funds/i.test(m)) return "This wallet has no test ETH, and gasless play isn't switched on for this site.";
  if (/NotEnoughStars/.test(m)) return "Not enough stars yet. Win more chapters on Sepolia.";
  return "The network didn't answer in time. Nothing was lost: try again.";
}
