import { useEffect } from "react";
import { Crawl, type CrawlPart } from "../components/Crawl";
import { W } from "../game/words";
import { HOW_TO_PLAY } from "../story/crawl";

const PARTS: CrawlPart[] = [
  { heading: "The story", body: "Ten years ago someone in your crew sold out your partner, Ash. Now you're back in Port Solace with a new crew. One of them is feeding the police again.", tone: "violet" },
  ...HOW_TO_PLAY,
  {
    heading: "Why nobody can cheat",
    body: "Played on-chain, the snitch is picked inside an encrypted smart contract (Zama FHEVM on Sepolia). The game itself never knows who it is.",
    lock: "🔒 Who the snitch is: nobody, not even us, until you cash out. Then everyone, with a proof.",
  },
  { heading: "What only you see", body: `Your ${W.bag.toLowerCase()}, your ${W.heat} level, every job result, every ${W.tail}, ${W.rumour} and ${W.wiretap}.`, lock: "🔒 Encrypted to your key. Nobody else can read them." },
  { heading: "Playing with friends", body: "In a room, each friend plays a seat from their own phone.", lock: "🔒 Each friend sees only their own role. Their choice to talk or stay quiet is sealed: even the contract only keeps whether the snitch talked." },
  { heading: "Paying in the shop", body: "The Boss Pass is paid with a confidential dollar.", lock: "🔒 The shop learns only 'paid in full: yes or no', never your balance." },
  { heading: "Practice", body: "Practice and the prologue run in your browser, with the same rules. Nothing goes on-chain." },
];

export function HowTo({ onBack }: { onBack(): void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onBack();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onBack]);
  return (
    <div className="mt-6">
      <Crawl eyebrow="SNITCH" title="How to play" parts={PARTS}>
        <button autoFocus onClick={onBack} className="h-12 w-full rounded-full bg-cyan text-base font-semibold text-ink">
          Got it
        </button>
      </Crawl>
    </div>
  );
}
