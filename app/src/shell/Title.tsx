import { useEffect } from "react";
import { useLocation } from "react-router";

// The tab title follows the screen, so history, bookmarks and shared tabs say where they lead.
// Link previews don't run scripts: they read index.html, and functions/room/[code].ts for invites.
const BRAND = "SNITCH";
const HOME = "SNITCH — someone at your table is talking";

function titleFor(path: string): string {
  const [, first, second] = path.split("/");
  switch (first) {
    case "":
      return HOME;
    case "city":
      return `Port Solace · ${BRAND}`;
    case "identity":
      return `Your boss · ${BRAND}`;
    case "run":
      return second === "0" ? `The Harbour · ${BRAND}` : second === "100" ? `Daily job · ${BRAND}` : second === "200" ? `Endless night · ${BRAND}` : `On the job · ${BRAND}`;
    case "evidence":
      return `Evidence board · ${BRAND}`;
    case "rooms":
      return `Play with friends · ${BRAND}`;
    case "room":
      return `Table ${second?.toUpperCase() ?? ""} · ${BRAND}`;
    case "about":
      return `About · ${BRAND}, the heist game nobody can cheat`;
    case "verify":
      return `Proof check · ${BRAND}`;
    case "shop":
      return `Shop · ${BRAND}`;
    case "record":
      return second ? `Boss ${second.slice(0, 6)}…${second.slice(-4)} · ${BRAND}` : `The record · ${BRAND}`;
    default:
      return HOME;
  }
}

export function Title() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = titleFor(pathname);
    // each page is its own canonical; a room invite or a game screen points at the page itself too
    const url = `${location.origin}${pathname === "/" ? "/" : pathname.replace(/\/$/, "")}`;
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", url);
    document.querySelector('meta[property="og:url"]')?.setAttribute("content", url);
  }, [pathname]);
  return null;
}
