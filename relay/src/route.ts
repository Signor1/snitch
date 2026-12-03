// Where one room message goes. Kept pure so the rules can be tested without a Worker.
//
// - `to` (a player's role): only that player.
// - `word` (a player's sealed talk / stay quiet): only the host.
// - everything else: everyone else in the room.
// Only the host may send what the host sends (lobby, role, ask, feed, end), and the host is whoever sent
// the room's first `lobby`. A message must say it is `from` the socket that sent it.

export const MAX_BYTES = 4096;
export const CODE = /^[A-Z0-9]{4,8}$/;
export const ME = /^[A-Za-z0-9]{4,16}$/;
const HOST_ONLY = new Set(["lobby", "role", "ask", "feed", "end"]);

export type Route = { drop: string } | { to: string } | { host: string } | { others: true };

export function route(raw: string, sender: string, host: string | null): { route: Route; host: string | null } {
  const drop = (why: string) => ({ route: { drop: why }, host });
  if (raw.length > MAX_BYTES) return drop("too big");
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return drop("not json");
  }
  if (!m || typeof m !== "object" || Array.isArray(m)) return drop("not an object");
  const msg = m as Record<string, unknown>;
  if (typeof msg.k !== "string") return drop("no kind");
  if (msg.from !== sender) return drop("from someone else");

  let next = host;
  if (msg.k === "lobby" && next === null) next = sender;
  if (HOST_ONLY.has(msg.k) && sender !== next) return { route: { drop: "host only" }, host: next };

  if ("to" in msg) {
    if (typeof msg.to !== "string" || !ME.test(msg.to)) return { route: { drop: "bad to" }, host: next };
    return { route: { to: msg.to }, host: next };
  }
  if (msg.k === "word") return next ? { route: { host: next }, host: next } : { route: { drop: "no host yet" }, host: next };
  return { route: { others: true }, host: next };
}

/** Sliding one-second window: at most `limit` messages per socket per second. */
export function allow(state: { start: number; count: number }, now: number, limit = 20) {
  if (now - state.start >= 1000) {
    state.start = now;
    state.count = 0;
  }
  state.count++;
  return state.count <= limit;
}

export function allowedOrigin(origin: string | null, list: string | undefined) {
  if (!origin) return false;
  return (list ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .includes(origin);
}
