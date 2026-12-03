import { AnimatePresence, motion } from "motion/react";
import { Pause as PauseIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { audio } from "../fx/audio";
import { SettingsScreen } from "../settings/SettingsPanel";
import { HowTo } from "./HowTo";
import { Hints, Menu } from "./Menu";

/** Opened with Esc. Nothing on the table changes while paused. */
export function Pause({ onRestart }: { onRestart(): void }) {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<"settings" | "how" | null>(null);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || open) return;
      audio.click();
      setOpen(true);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);

  const close = () => (setPanel(null), setOpen(false));
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Pause" className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.07] text-mist-dim transition-colors hover:bg-white/[0.12] hover:text-mist">
        <PauseIcon className="size-4 fill-current" aria-hidden />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="pointer-events-auto fixed inset-0 z-40 flex h-[100dvh] w-[100vw] flex-col justify-[safe_center] overflow-y-auto bg-ink/95 px-6 py-8 sm:px-16" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-label="Paused">
            <p className="eyebrow text-mist-dim">Paused</p>
            <h2 className="display mt-1 text-4xl text-mist sm:text-6xl">The table waits.</h2>
            {panel === "how" ? (
              <HowTo onBack={() => setPanel(null)} />
            ) : (
              <div className="mt-8">
                <Menu
                  size="md"
                  onBack={close}
                  items={[
                    { label: "Resume", hint: "Back to the table.", run: close },
                    { label: "How to play", minor: true, hint: "The whole game in four lines.", run: () => setPanel("how") },
                    { label: "Settings", minor: true, hint: "Sound, graphics and accessibility.", run: () => setPanel("settings") },
                    { label: "Restart run", minor: true, hint: "A fresh crew and a new hidden snitch. This run is lost.", run: () => (close(), onRestart()) },
                    { label: "Quit to city", minor: true, hint: "Leave this run. Your loot is lost.", run: () => nav("/city") },
                  ]}
                />
              </div>
            )}
            <div className="mt-8">
              <Hints back />
            </div>
            {panel === "settings" && <SettingsScreen onClose={() => setPanel(null)} />}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
