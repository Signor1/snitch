import clsx from "clsx";
import { Check, Eye, EyeOff, Siren } from "lucide-react";
import { useMemo } from "react";
import { board, type Board } from "../game/board";
import { useSnitch } from "../game/store";

/** The board for the run in progress. */
export function useBoard(): Board {
  const crew = useSnitch((s) => s.crew);
  const log = useSnitch((s) => s.log);
  const out = useSnitch((s) => s.out);
  return useMemo(() => board(crew, log, out), [crew, log, out]);
}

function Mark({ went, tipped }: { went: boolean; tipped: boolean }) {
  if (!went) return <span className="mx-auto block size-1 rounded-full bg-mist-faint/50" />;
  return <span className={clsx("mx-auto block size-3.5 rounded-[3px]", tipped ? "bg-heat" : "bg-mist/80")} />;
}

/**
 * Who went on which job, and which jobs the police knew about. `focus` shades one job's column
 * (the one that just happened).
 */
export function CaseBoard({ b, focus, className }: { b: Board; focus?: number; className?: string }) {
  const follows = b.rows.some((r) => r.sighting || r.called);
  return (
    <figure className={className}>
      <figcaption className="text-base leading-snug text-mist">{b.summary}</figcaption>
      {b.jobs.length > 0 && (
        <div className="mt-3 overflow-x-auto [scrollbar-width:none]">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-mist-dim">
                <th scope="col" className="pb-1.5 text-left font-semibold">
                  Crew
                </th>
                {b.jobs.map((j) => (
                  <th key={j.index} scope="col" className={clsx("w-10 rounded-t-md px-1 pt-1 pb-2 text-center font-semibold tabular-nums", focus === j.index && "bg-white/[0.06]")}>
                    <span className="block">{j.index + 1}</span>
                    {j.tipped ? <Siren className="mx-auto mt-0.5 size-3.5 text-heat" aria-label="Police came" /> : <Check className="mx-auto mt-0.5 size-3.5 text-mist-faint" aria-label="Clean" />}
                  </th>
                ))}
                {follows && (
                  <th scope="col" className="pb-1.5 pl-3 text-left font-semibold">
                    Follows
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r) => (
                <tr key={r.id} className={clsx(r.called === "wrong" && "opacity-45")}>
                  <th scope="row" className={clsx("border-t border-white/[0.06] py-2.5 pr-4 text-left font-normal whitespace-nowrap", r.suspect && "shadow-[inset_2px_0_0_#ff2d6f]")}>
                    <span className={clsx("font-semibold", r.suspect ? "pl-2 text-heat" : "text-mist", r.called === "wrong" && "line-through")}>{r.name}</span>
                  </th>
                  {r.went.map((w, i) => (
                    <td key={i} className={clsx("border-t border-white/[0.06] px-1 py-2.5", focus === i && "bg-white/[0.06]")}>
                      <span className="sr-only">{w ? (b.jobs[i].tipped ? "went, police came" : "went") : "stayed home"}</span>
                      <Mark went={w} tipped={b.jobs[i].tipped} />
                    </td>
                  ))}
                  {follows && (
                    <td className="border-t border-white/[0.06] py-2.5 pl-4 whitespace-nowrap">
                      {r.called === "right" ? (
                        <span className="font-semibold text-cyan">Caught</span>
                      ) : r.called === "wrong" ? (
                        <span className="text-mist-faint">Walked out</span>
                      ) : r.sighting === "seen" ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-heat">
                          <Eye className="size-3.5" aria-hidden />
                          Seen at precinct
                        </span>
                      ) : r.sighting === "clear" ? (
                        <span className="inline-flex items-center gap-1 text-mist-dim">
                          <EyeOff className="size-3.5" aria-hidden />
                          Nothing odd
                        </span>
                      ) : null}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-mist-dim">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded-[3px] bg-mist/80" /> Went
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded-[3px] bg-heat" /> Went, police came
            </span>
          </p>
        </div>
      )}
    </figure>
  );
}
