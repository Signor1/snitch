import clsx from "clsx";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

/** The panel the game's choices sit in: bottom of the screen, below the status bar, one column. */
export function Sheet({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="pointer-events-auto fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4">
      <section aria-label={label} className={clsx("panel mx-auto flex max-h-[calc(100dvh-var(--hud-top,9rem)-0.75rem)] w-full flex-col rounded-lg max-sm:max-h-[min(60dvh,calc(100dvh-var(--hud-top,9rem)-0.75rem))]", wide ? "max-w-2xl" : "max-w-lg")}>
        {children}
      </section>
    </div>
  );
}

/** Title row of every step. Ash's tutorial keeps its bubble above it. */
export function SheetHead({ title, sub, back, right }: { title: string; sub?: string; back?: () => void; right?: ReactNode }) {
  return (
    <header data-guide-above className="flex items-start gap-2 px-5 pt-4 pb-3 sm:px-6 sm:pt-5 sm:pb-4">
      {back && (
        <button type="button" onClick={back} aria-label="Back" className="-ml-2 grid size-10 shrink-0 place-items-center rounded-md text-mist-dim transition-colors hover:bg-white/[0.08] hover:text-mist">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
      )}
      <div className={clsx("min-w-0 flex-1", back && "pt-1.5")}>
        <h2 className="display-soft text-lg leading-tight text-mist sm:text-xl">{title}</h2>
        {sub && <p className="mt-1 text-base text-mist-dim">{sub}</p>}
      </div>
      {right && <div className="pt-1.5">{right}</div>}
    </header>
  );
}

