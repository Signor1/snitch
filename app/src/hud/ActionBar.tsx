import clsx from "clsx";
import { Button, Ritual } from "../components/ui";
import { useEffect, useState } from "react";
import { away, need, useSnitch, type Tool } from "../game/store";
import { teamSize } from "../game/data";
import { blackout, teamProblem } from "../game/tasks";
import { W } from "../game/words";

const BUSY_COPY: Record<string, string> = {
  tail: "Following them through the rain. Only you will see the answer",
  wiretap: "Listening in. Only you will hear it",
  accuse: "The room goes quiet",
  end: "Counting the loot. Unlocking who the snitch was",
};

export function ActionBar() {
  const s = useSnitch();
  const chapter = s.chapter!;
  const job = chapter.jobs[s.job];
  const left = s.crew.length - s.out.length;
  const n = need(s.tool, chapter, s.job);
  const stuck = !job || left - s.benched.length < (job ? teamSize(job) : 0);
  const problem = s.tool === "team" ? teamProblem(job, s.selected, away(s), s.crew) : null;
  const ready = s.selected.length === n && !problem;
  const dark = blackout(job);

  // Rush jobs: at zero the crew picks for you.
  const rush = job?.task.kind === "rush" && !stuck ? job.task.seconds : 0;
  const [left_s, setLeft] = useState(rush);
  useEffect(() => {
    setLeft(rush);
    if (!rush) return;
    const id = setInterval(() => setLeft((x) => x - 1), 1000);
    return () => clearInterval(id);
  }, [rush, s.job]);
  useEffect(() => {
    if (rush && left_s <= 0 && !s.busy) s.rushOut();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left_s]);

  const tools: { id: Tool; label: string; hint: string; off: boolean; show: boolean }[] = [
    { id: "team", label: "Pick crew", hint: "Choose who goes on the next job.", off: stuck, show: true },
    { id: "tail", label: `${W.tail} (${s.favors})`, hint: "Have someone followed tonight. Usually right, not always.", off: s.favors <= 0 || dark, show: true },
    { id: "wiretap", label: s.wiretapUsed ? `${W.wiretap} used` : W.wiretap, hint: "Pick two. Tells you for certain if the snitch is one of them. Once per run.", off: s.wiretapUsed || dark, show: chapter.wiretap },
    { id: "accuse", label: W.accuse, hint: "Name the snitch. Right: loot doubles. Wrong: Wanted +1.", off: left <= 1 || s.caught, show: true },
  ];

  let prompt = "";
  let cta = "";
  if (s.tool === "team") {
    prompt = stuck ? "Not enough crew left for the next job. Cash out and keep your loot." : ready ? `Crew ready for the ${job.name.toLowerCase()}. Tap Send the crew.` : (problem ?? "");
    cta = "Send the crew";
  } else if (s.tool === "tail") {
    prompt = ready ? "Have them followed tonight? Only you will see what they find." : "Tap the person you want followed.";
    cta = "Follow them";
  } else if (s.tool === "wiretap") {
    prompt = ready ? "Tap both phones? Only you will hear it." : `Tap two people to listen in on (${s.selected.length}/2).`;
    cta = "Listen in";
  } else {
    prompt = ready ? "Sure? If you're wrong, a loyal friend walks out and your Wanted level goes up." : "Tap the one you think is the snitch.";
    cta = "Call them out";
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="mb-3 flex min-h-10 items-center justify-center text-center" aria-live="polite">
        {s.busy && s.busy !== "job" ? <Ritual phase={s.phase ?? "sending"} label={BUSY_COPY[s.busy]} /> : (
          <p className="text-base text-mist sm:text-lg">
            {rush > 0 && s.tool === "team" && <span className={`num mr-2 rounded-full border px-2 py-0.5 ${left_s <= 8 ? "border-heat text-heat" : "border-cyan/60 text-cyan"}`}>0:{String(Math.max(0, left_s)).padStart(2, "0")}</span>}
            {prompt}
          </p>
        )}
      </div>
      <div className="panel flex flex-wrap items-center gap-1.5 rounded-[1.75rem] p-1.5">
        <div className="flex flex-1 gap-1 overflow-x-auto [scrollbar-width:none]" role="tablist" aria-label="Actions">
          {tools
            .filter((t) => t.show)
            .map((t) => (
              <button
                key={t.id}
                data-guide={`tool-${t.id}`}
                role="tab"
                aria-selected={s.tool === t.id}
                disabled={!!s.busy || t.off}
                title={t.hint}
                onClick={() => s.setTool(t.id)}
                className={clsx(
                  "h-11 shrink-0 rounded-full px-4 text-base font-semibold whitespace-nowrap transition-colors disabled:opacity-35",
                  s.tool === t.id ? (t.id === "accuse" ? "bg-heat/20 text-heat" : "bg-amethyst text-mist") : "text-mist-dim hover:text-mist",
                )}
              >
                {t.label}
              </button>
            ))}
        </div>
        <div className="flex w-full gap-1.5 sm:w-auto">
          <Button data-guide="walk" kind="ghost" className="flex-1 sm:flex-none" disabled={!!s.busy} onClick={() => void s.walk()} title="End the run, keep your loot and see who the snitch was">
            {W.walk}
          </Button>
          <Button data-guide="go" kind={s.tool === "accuse" ? "heat" : "cyan"} className="flex-[2] sm:min-w-40 sm:flex-none" disabled={!!s.busy || !ready || (s.tool === "team" && stuck)} onClick={() => void s.go()}>
            {cta}
          </Button>
        </div>
      </div>
    </div>
  );
}
