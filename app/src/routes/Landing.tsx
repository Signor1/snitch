import { motion } from "motion/react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Logo, Mark } from "../brand/Mark";
import { CHAPTERS } from "../game/data";
import { DAILY_ID, ENDLESS_ID, bestOf, dayNumber } from "../game/modes";
import { money } from "../components/ui";
import { useSnitch } from "../game/store";
import { useSceneAudio } from "../hooks/useSceneAudio";
import { SettingsScreen } from "../settings/SettingsPanel";
import { useProfile } from "../settings/store";
import { HowTo } from "../shell/HowTo";
import { Hints, Menu, type MenuItem } from "../shell/Menu";
import { useFilm } from "../shell/film";

export default function Landing() {
  const nav = useNavigate();
  const me = useProfile((s) => s.identity);
  const progress = useSnitch((s) => s.progress);
  const played = Object.keys(progress).length > 0;
  const resume = CHAPTERS.find((c) => c.open && !(progress[c.id]?.stars ?? 0));
  const day = dayNumber();
  const daily = bestOf(DAILY_ID, day);
  const endless = bestOf(ENDLESS_ID);
  const [panel, setPanel] = useState<"settings" | "how" | "credits" | null>(null);
  useSceneAudio("title");
  const film = useFilm((s) => s.playing);

  const intro: MenuItem = { label: "Watch the intro", hint: "The night Ash went down, ten years ago. Under a minute.", run: () => useFilm.getState().play() };
  const how: MenuItem = { label: "How to play", minor: true, hint: "The rules in one minute, and who can see what.", run: () => setPanel("how") };
  const settings: MenuItem = { label: "Settings", minor: true, hint: "Sound, graphics, difficulty and accessibility.", run: () => setPanel("settings") };
  const about: MenuItem = { label: "About the game", minor: true, hint: "What SNITCH is, and why nobody can cheat, not even us.", run: () => nav("/about") };
  const credits: MenuItem = { label: "Credits", minor: true, hint: "The people and free libraries behind this game.", run: () => setPanel("credits") };
  const prologueDone = !!progress[0];

  // Someone new gets one thing to do: play. Names, passkeys and the rest of the menu come after
  // the prologue, once they know what the game is.
  const items: MenuItem[] = !me
    ? [
        prologueDone
          ? { label: "Continue", hint: "You got out of the harbour. Pick a name and a face to keep going.", run: () => nav("/identity") }
          : { label: "Play", hint: "Three short jobs with Ash. Five minutes. No sign-up.", run: () => nav("/run/0") },
        { ...intro, minor: true },
        { label: "Sign in", minor: true, hint: "Played before on another device? Your passkey brings your boss back.", run: () => nav("/identity") },
        how,
        settings,
        about,
        credits,
      ]
    : [
        ...(played ? [{ label: "Continue", hint: resume ? `Pick up the story: ${resume.prologue ? "the Prologue" : `Chapter ${resume.id}`}, ${resume.name}.` : `Back to the city as ${me.boss}, boss of ${me.crew}.`, run: () => nav(resume ? `/run/${resume.id}` : "/city") }] : []),
        { label: "Chapters", hint: "Replay any chapter you've opened, on any difficulty.", run: () => nav("/city") },
        ...(played ? [{ label: "Clue board", hint: "Every clue you've found. Who is Echo?", run: () => nav("/evidence") }] : []),
        { label: "Play with friends", hint: "Open a room and invite friends to sit in your crew. One of them might be the snitch.", run: () => nav("/rooms") },
        { label: `Daily job #${day}`, hint: `Four jobs, the same table and the same snitch for everyone today.${daily ? ` Your best today: ${money(daily.payout)}.` : ""}`, run: () => nav(`/run/${DAILY_ID}`) },
        { label: "Endless night", hint: `Twenty jobs, each bigger than the last. Know when to cash out.${endless ? ` Your best: ${money(endless.payout)} after ${endless.jobs} jobs.` : ""}`, run: () => nav(`/run/${ENDLESS_ID}`) },
        { label: "The record", minor: true, hint: "The leaderboard, written by the contract after it checks every proof.", run: () => nav("/record") },
        { label: "The shop", minor: true, hint: "The Boss Pass, paid in a confidential dollar, and cosmetics you earn with stars.", run: () => nav("/shop") },
        { label: "Identity", minor: true, hint: "Change your name, your look and your crew.", run: () => nav("/identity") },
        { ...intro, minor: true },
        how,
        settings,
        about,
        credits,
      ];

  if (film) return null;
  return (
    <div className="pointer-events-none relative flex min-h-dvh flex-col">
      <div className="fixed inset-0 bg-[linear-gradient(90deg,rgb(5_5_5/0.94)_0%,rgb(5_5_5/0.62)_40%,transparent_70%)] max-lg:bg-[linear-gradient(0deg,rgb(5_5_5/0.96)_0%,rgb(5_5_5/0.6)_60%,rgb(5_5_5/0.3)_100%)]" />
      <div className="fixed inset-x-0 top-0 h-[5dvh] bg-ink" />
      <div className="fixed inset-x-0 bottom-0 h-[5dvh] bg-ink" />

      <main className="pointer-events-auto relative mx-auto flex w-full max-w-7xl flex-1 flex-col justify-end px-6 pt-[8dvh] pb-[8dvh] sm:px-10 lg:justify-center">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }}>
          <div className="flex items-center gap-3">
            <Mark size={56} />
            <Logo height={64} />
          </div>
          <p className="display-soft mt-2 text-lg text-mist-dim">
            Someone at your table is <span className="text-cyan">talking.</span>
          </p>
        </motion.div>

        {panel === null && (
          <div className="mt-7">
            <Menu items={items} />
          </div>
        )}
        {panel === "how" && <HowTo onBack={() => setPanel(null)} />}
        {panel === "credits" && (
          <div className="panel mt-8 max-w-lg rounded-lg p-6">
            <h2 className="display-soft text-2xl text-mist">Credits</h2>
            <p className="mt-3 text-base text-mist-dim">Built for the Zama Developer Program, Season 5. Encryption by the Zama Protocol (FHEVM) on Ethereum Sepolia.</p>
            <p className="mt-2 text-base text-mist-dim">People and animations: Quaternius (CC0). The city, the rooms and the cars are built in code for SNITCH. Music and sound are generated live in your browser. Full list in CREDITS.md.</p>
            <p className="mt-4 text-sm text-mist-dim">This project is not audited, endorsed or operated by Zama. Use at your own risk.</p>
            <button onClick={() => setPanel(null)} className="mt-5 h-11 rounded-md bg-white/[0.06] px-6 text-base text-mist hover:bg-white/[0.1]">
              Back
            </button>
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
          <Hints back={panel !== null} />
        </div>
      </main>
      {panel === "settings" && <SettingsScreen onClose={() => setPanel(null)} />}
    </div>
  );
}
