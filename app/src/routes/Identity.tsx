import clsx from "clsx";
import { Check, Dices } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Button, TopBar } from "../components/ui";
import { audio } from "../fx/audio";
import { useAccount } from "../chain/account";
import { useSnitch } from "../game/store";
import { useSceneAudio } from "../hooks/useSceneAudio";
import { BOSS_LOOKS, useProfile } from "../settings/store";

const clean = (s: string) => s.replace(/[^\p{L}\p{N} '-]/gu, "").slice(0, 16);

const BOSS_NAMES = ["Kelvin", "Lady Vee", "Mack", "Duchess", "Tito", "Rosa", "Big Sal", "Nina Blue", "Cass", "Smokey", "Jojo", "Vito"];
const CREW_NAMES = ["Night Shift", "Velvet Hands", "Quiet Money", "The Long Con", "Last Call", "Silver Tongues", "Low Tide", "Neon Saints", "Back Door", "Cold Coffee"];
const pick = (list: string[], not: string) => {
  const rest = list.filter((x) => x !== not);
  return rest[Math.floor(Math.random() * rest.length)];
};

/** One name field with a dice button for people who don't want to think of one. */
function NameField({ label, hint, value, set, ideas, field, error }: { label: string; hint: string; value: string; set(v: string): void; ideas: string[]; field: React.RefObject<HTMLInputElement | null>; error?: string }) {
  const id = label.replace(/\W+/g, "-").toLowerCase();
  return (
    <div>
      <label htmlFor={id} className="block text-base font-semibold text-mist">
        {label}
      </label>
      <p className="text-sm text-mist-dim">{hint}</p>
      <div className="mt-2 flex gap-2">
        <input
          id={id}
          ref={field}
          value={value}
          onChange={(e) => set(clean(e.target.value))}
          placeholder={`e.g. ${ideas[0]}`}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="next"
          maxLength={16}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={clsx("h-12 min-w-0 flex-1 rounded-md border bg-ink/70 px-4 text-lg text-mist placeholder:text-mist-faint focus:outline-none", error ? "border-heat" : "border-line focus:border-cyan")}
        />
        <button
          type="button"
          onClick={() => {
            audio.select();
            set(pick(ideas, value));
          }}
          aria-label={`Random idea for ${label.toLowerCase()}`}
          title="Pick one for me"
          className="grid h-12 w-12 shrink-0 place-items-center rounded-md bg-white/[0.06] text-2xl transition-colors hover:bg-white/[0.1] "
        >
          <Dices className="size-6" aria-hidden />
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-heat">
          {error}
        </p>
      )}
    </div>
  );
}

export default function Identity() {
  const nav = useNavigate();
  const saved = useProfile((s) => s.identity);
  const existing = !!saved;
  // straight out of the prologue, before ever picking a name
  const prologueDone = useSnitch((s) => !!s.progress[0]);
  const fresh = !saved && prologueDone;
  const setIdentity = useProfile((s) => s.setIdentity);
  const setPreview = useProfile((s) => s.setPreview);
  const [boss, setBoss] = useState(saved?.boss ?? "");
  const [crew, setCrew] = useState(saved?.crew ?? "");
  const [look, setLook] = useState(saved?.look ?? 0);
  const [tried, setTried] = useState(false);
  const account = useAccount();
  const [note, setNote] = useState<string>();
  /** The passkey was cancelled: offer to try again or carry on without one. */
  const [stuck, setStuck] = useState(false);
  const bossField = useRef<HTMLInputElement>(null);
  const crewField = useRef<HTMLInputElement>(null);
  useSceneAudio("city");

  // the boss in the hideout behind this card changes as you pick
  useEffect(() => {
    setPreview(look);
  }, [look, setPreview]);
  useEffect(() => () => setPreview(undefined), [setPreview]);

  const bossError = tried && boss.trim().length < 2 ? "Give yourself a name (two letters or more), or tap the dice." : undefined;
  const crewError = tried && crew.trim().length < 2 ? "Name your crew (two letters or more), or tap the dice." : undefined;
  const chosen = BOSS_LOOKS[look];

  const finish = () => {
    setIdentity({ boss: boss.trim(), crew: crew.trim(), look, tag: chosen.tag });
    nav(useSnitch.getState().progress[0] ? "/city" : "/run/0");
  };

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    setTried(true);
    if (boss.trim().length < 2) return bossField.current?.focus();
    if (crew.trim().length < 2) return crewField.current?.focus();
    audio.select();
    if (useAccount.getState().kind === "none") {
      const ok = await account.create(boss.trim());
      if (!ok) {
        const p = useAccount.getState().problem;
        if (p === "cancelled") return setStuck(true);
        // no passkeys here: play on this device, and say what that means
        account.useDevice();
        setNote("This browser can't save your boss to a passkey, so they live on this device only.");
      }
    }
    finish();
  };

  const signIn = async () => {
    audio.select();
    setNote(undefined);
    const r = await account.signIn();
    if (r === "found") return nav("/city");
    if (r === "empty") setNote("Signed in. That passkey has no saved boss yet: pick one below.");
    else if (useAccount.getState().problem !== "cancelled") setNote(useAccount.getState().error);
  };

  return (
    <div className="relative min-h-dvh">
      {/* darker on the left, where the card is; the boss stays visible on the right */}
      <div className="pointer-events-none fixed inset-0 bg-ink/85 lg:bg-[linear-gradient(90deg,rgb(7_5_14/0.92)_0%,rgb(7_5_14/0.75)_48%,rgb(7_5_14/0)_75%)]" />
      <TopBar />
      <main className="relative mx-auto w-full max-w-7xl px-4 pb-10 sm:px-8">
        <motion.form onSubmit={(e) => void submit(e)} noValidate className="panel pointer-events-auto w-full max-w-xl rounded-lg p-5 sm:p-8" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <p className="eyebrow text-mist-dim">{fresh ? "Ten years later" : existing ? "Your boss" : "New boss"}</p>
          <h1 className="display mt-1 text-3xl text-mist sm:text-5xl">Who runs this crew?</h1>
          <p className="mt-2 text-base text-mist-dim">
            {fresh ? "You got out. Ash didn't. Pick a face and two names to keep your progress. It takes ten seconds." : "Pick a face and two names. It takes ten seconds, and you can change it later."}
          </p>
          {account.kind === "none" && (
            <button type="button" onClick={() => void signIn()} disabled={!!account.busy} className="mt-4 flex w-full items-center justify-between gap-3 rounded-lg bg-white/[0.06] px-5 py-4 text-left transition-colors hover:bg-white/[0.1] disabled:opacity-60">
              <span>
                <span className="block text-base font-semibold text-mist">Played before on another phone?</span>
                <span className="block text-sm text-mist-dim">Sign in with your passkey and your boss comes back.</span>
              </span>
              <span className="shrink-0 rounded-md bg-white/[0.1] px-3 py-1.5 text-sm font-semibold text-mist">{account.busy === "signin" ? "Signing in…" : "Sign in"}</span>
            </button>
          )}
          {note && (
            <p className="mt-3 rounded-md border-l-[3px] border-mist-dim bg-white/[0.05] px-3.5 py-2.5 text-sm text-mist" role="status">
              {note}
            </p>
          )}

          <fieldset className="mt-5">
            <legend className="text-base font-semibold text-mist">Pick your boss</legend>
            <div className="mt-3 grid grid-cols-4 gap-2 sm:gap-3" role="radiogroup" aria-label="Your boss">
              {BOSS_LOOKS.map((b, i) => {
                const on = look === i;
                return (
                  <button
                    key={b.name}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={`${b.name}: ${b.line}`}
                    onClick={() => {
                      audio.select();
                      setLook(i);
                    }}
                    className={clsx("group relative overflow-hidden rounded-lg border-2 text-left", on ? "border-cyan" : "border-transparent hover:border-mist-faint")}
                  >
                    <img src={b.photo} alt="" width={240} height={300} className={clsx("aspect-[4/5] w-full object-cover transition-[filter]", on ? "" : "brightness-75 saturate-50 group-hover:brightness-100 group-hover:saturate-100")} />
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/85 to-transparent px-1.5 pt-6 pb-1.5 sm:px-2.5 sm:pb-2">
                      <span className="display-soft block text-sm leading-tight text-mist sm:text-base">{b.name.replace("The ", "")}</span>
                    </span>
                    {on && <span className="absolute top-1.5 right-1.5 grid h-6 w-6 place-items-center rounded-full bg-cyan text-sm font-bold text-ink sm:h-7 sm:w-7 sm:text-sm" aria-hidden>
                        <Check className="size-4" strokeWidth={3} />
                      </span>}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 min-h-6 text-base text-mist-dim" aria-live="polite">
              <span className="font-semibold text-mist">{chosen.name}.</span> {chosen.line}
            </p>
          </fieldset>

          <fieldset className="mt-5 space-y-4">
            <legend className="text-base font-semibold text-mist">Your names</legend>
            <NameField label="Your street name" hint="What the crew calls you." value={boss} set={setBoss} ideas={BOSS_NAMES} field={bossField} error={bossError} />
            <NameField label="Your crew's name" hint="It goes up in neon over your hideout." value={crew} set={setCrew} ideas={CREW_NAMES} field={crewField} error={crewError} />
          </fieldset>

          {stuck ? (
            <div className="mt-7 rounded-lg border border-heat/50 bg-heat/10 p-4" role="alert">
              <p className="text-base font-semibold text-mist">No passkey was made.</p>
              <p className="mt-1 text-sm text-mist-dim">A passkey keeps your boss safe and brings it back on your other devices. Without one, your boss lives on this device only.</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Button type="button" kind="cyan" className="flex-1" onClick={() => (setStuck(false), void submit())}>
                  Try the passkey again
                </Button>
                <Button
                  type="button"
                  kind="ghost"
                  className="flex-1"
                  onClick={() => {
                    account.useDevice();
                    finish();
                  }}
                >
                  Play on this device only
                </Button>
              </div>
            </div>
          ) : (
            <Button type="submit" kind="cyan" size="lg" className="mt-7 w-full" disabled={account.busy === "create"}>
              {account.busy === "create" ? "Waiting for your passkey…" : saved ? "Save and continue" : "Start playing"}
            </Button>
          )}
          <p className="mt-3 text-sm text-mist-faint">
            {account.kind === "none" ? "Your account is a passkey: Face ID, a fingerprint or your screen lock. No password, no email. " : ""}
            Sound, picture quality and text size are under Settings, top right.
          </p>
        </motion.form>
      </main>
    </div>
  );
}
