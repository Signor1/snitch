import clsx from "clsx";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Button, TopBar } from "../components/ui";
import { audio } from "../fx/audio";
import { useSnitch } from "../game/store";
import { useSceneAudio } from "../hooks/useSceneAudio";
import { BOSS_LOOKS, CREW_TAGS, useProfile } from "../settings/store";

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
          className={clsx("h-12 min-w-0 flex-1 rounded-xl border bg-ink/70 px-4 text-lg text-mist placeholder:text-mist-faint focus:outline-none", error ? "border-heat" : "border-line focus:border-cyan")}
        />
        <button
          type="button"
          onClick={() => {
            audio.select();
            set(pick(ideas, value));
          }}
          aria-label={`Random idea for ${label.toLowerCase()}`}
          title="Pick one for me"
          className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-line bg-ink/60 text-2xl transition-colors hover:border-violet focus-visible:border-cyan"
        >
          🎲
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
  const setIdentity = useProfile((s) => s.setIdentity);
  const setPreview = useProfile((s) => s.setPreview);
  const [boss, setBoss] = useState(saved?.boss ?? "");
  const [crew, setCrew] = useState(saved?.crew ?? "");
  const [look, setLook] = useState(saved?.look ?? 0);
  const [tried, setTried] = useState(false);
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

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (boss.trim().length < 2) return bossField.current?.focus();
    if (crew.trim().length < 2) return crewField.current?.focus();
    audio.select();
    setIdentity({ boss: boss.trim(), crew: crew.trim(), look, tag: chosen.tag });
    nav(useSnitch.getState().progress[0] ? "/city" : "/run/0");
  };

  return (
    <div className="relative min-h-dvh">
      {/* darker on the left, where the card is; the boss stays visible on the right */}
      <div className="pointer-events-none fixed inset-0 bg-ink/85 lg:bg-[linear-gradient(90deg,rgb(7_5_14/0.92)_0%,rgb(7_5_14/0.75)_48%,rgb(7_5_14/0)_75%)]" />
      <TopBar />
      <main className="relative mx-auto w-full max-w-7xl px-4 pb-10 sm:px-8">
        <motion.form onSubmit={submit} noValidate className="panel pointer-events-auto w-full max-w-xl rounded-3xl p-5 sm:p-8" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <p className="eyebrow text-violet">New boss</p>
          <h1 className="display neon-violet mt-1 text-3xl text-mist sm:text-5xl">Who runs this crew?</h1>
          <p className="mt-2 text-base text-mist-dim">Pick a face and two names. It takes ten seconds, and you can change it later.</p>

          <fieldset className="mt-5">
            <legend className="text-base font-semibold text-mist">1 · Pick your boss</legend>
            <div className="mt-3 grid grid-cols-4 gap-2 sm:gap-3" role="radiogroup" aria-label="Your boss">
              {BOSS_LOOKS.map((b, i) => {
                const on = look === i;
                const colour = CREW_TAGS[b.tag].color;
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
                    className={clsx("group relative overflow-hidden rounded-2xl border-2 text-left transition-transform focus-visible:outline-none", on ? "scale-[1.02] border-cyan" : "border-line hover:border-violet focus-visible:border-violet")}
                    style={on ? { boxShadow: `0 0 26px ${colour}55` } : undefined}
                  >
                    <img src={b.photo} alt="" width={240} height={300} className={clsx("aspect-[4/5] w-full object-cover transition-[filter]", on ? "" : "brightness-75 saturate-50 group-hover:brightness-100 group-hover:saturate-100")} />
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/85 to-transparent px-1.5 pt-6 pb-1.5 sm:px-2.5 sm:pb-2">
                      <span className="display-soft block text-sm leading-tight text-mist sm:text-base">{b.name.replace("The ", "")}</span>
                    </span>
                    {on && <span className="absolute top-1.5 right-1.5 grid h-6 w-6 place-items-center rounded-full bg-cyan text-xs font-bold text-ink sm:h-7 sm:w-7 sm:text-sm" aria-hidden>✓</span>}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 min-h-6 text-base text-mist-dim" aria-live="polite">
              <span className="font-semibold text-mist">{chosen.name}.</span> {chosen.line}
            </p>
          </fieldset>

          <fieldset className="mt-5 space-y-4">
            <legend className="text-base font-semibold text-mist">2 · Your names</legend>
            <NameField label="Your street name" hint="What the crew calls you." value={boss} set={setBoss} ideas={BOSS_NAMES} field={bossField} error={bossError} />
            <NameField label="Your crew's name" hint="It goes up in neon over your hideout." value={crew} set={setCrew} ideas={CREW_NAMES} field={crewField} error={crewError} />
          </fieldset>

          <Button type="submit" kind="cyan" size="lg" className="mt-7 w-full">
            {saved ? "Save and continue" : "Start playing"}
          </Button>
          <p className="mt-3 text-sm text-mist-faint">Sound, picture quality and text size are under the ⚙ gear, top right.</p>
        </motion.form>
      </main>
    </div>
  );
}
