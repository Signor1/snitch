import { Component, type ReactNode } from "react";

// A new deploy removes the old hashed chunks, so a tab left open asks for files that are gone.
// Reload once to pick up the new build; the flag stops a reload loop if the network is the problem.
const RELOADED = "snitch:reloaded";
const isStale = (e: unknown) => /dynamically imported module|Importing a module script failed|Failed to fetch|ChunkLoadError|preload/i.test(String((e as Error)?.message ?? e));

export function reloadOnce(): boolean {
  try {
    if (sessionStorage.getItem(RELOADED)) return false;
    sessionStorage.setItem(RELOADED, "1");
  } catch {
    /* private mode: still worth one try */
  }
  location.reload();
  return true;
}

// Vite fires this when a lazy chunk's preload fails.
window.addEventListener("vite:preloadError", (e) => {
  e.preventDefault();
  reloadOnce();
});
// A successful start means the build on screen is current again.
window.addEventListener("load", () => setTimeout(() => sessionStorage.removeItem(RELOADED), 10_000), { once: true });

type Props = {
  children: ReactNode;
  /** Draw nothing on failure (for the 3D world: the menus still work without it). */ quiet?: boolean;
};

export class Guard extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    if (isStale(error) && reloadOnce()) return;
    if (import.meta.env.DEV) console.error("[guard]", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.quiet) return null;
    return (
      <div role="alert" className="pointer-events-auto fixed inset-0 z-50 grid place-items-center bg-ink p-6 text-center">
        <div className="max-w-md">
          <p className="eyebrow text-cyan">Something broke</p>
          <h1 className="display mt-3 text-3xl text-mist">The table got knocked over.</h1>
          <p className="mt-3 text-mist-dim">Anything on-chain is safe: your run lives in the contract and picks up where it was.</p>
          <button onClick={() => location.reload()} className="mt-6 h-11 rounded-md bg-cyan px-6 font-semibold text-ink">
            Reload
          </button>
        </div>
      </div>
    );
  }
}
