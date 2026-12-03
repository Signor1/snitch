// Practice rooms pass messages through the SNITCH relay (relay/, a Cloudflare Durable Object per room) when
// VITE_RELAY_URL is set, so friends join from their own phones. Without it they fall back to a
// BroadcastChannel, which only reaches other tabs of this browser. Either way the host's tab holds the
// practice secrets; on-chain rooms keep them encrypted in SnitchRooms.sol and don't use this at all.

export type Msg =
  | { k: "hello"; from: string; name: string }
  | { k: "lobby"; from: string; host: string; hostName: string; chapter: number; difficulty: number; seats: (Seat | null)[]; started: boolean }
  | { k: "take"; from: string; name: string; seat: number }
  | { k: "leave"; from: string }
  | { k: "role"; from: string; to: string; snitch: boolean }
  | { k: "ask"; from: string; job: number; name: string; seats: number[]; until: number }
  /** The host only reads it if the seat is the snitch. */
  | { k: "word"; from: string; job: number; seat: number; talk: boolean }
  | { k: "feed"; from: string; tone: "good" | "bad" | "info"; title: string; body: string }
  | { k: "end"; from: string; snitch: number; snitchWon: boolean; payout: number };

export interface Seat {
  id: string;
  name: string;
}

export interface Net {
  send(m: Msg): void;
  close(): void;
}

const RELAY = (import.meta.env.VITE_RELAY_URL as string | undefined)?.replace(/\/$/, "");
/** Practice rooms reach other phones (not just other tabs). */
export const relayed = !!RELAY;

/**
 * Joins a room's message channel. `reopened` runs after the connection drops and comes back, so the caller
 * can say hello again (the host replays the lobby, a guest asks for it).
 */
export function connect(room: string, on: (m: Msg) => void, opts: { reopened?: () => void } = {}): Net {
  return RELAY ? socket(`${RELAY.replace(/^http/, "ws")}/room/${encodeURIComponent(room)}?me=${me}`, on, opts) : channel(room, on);
}

function channel(room: string, on: (m: Msg) => void): Net {
  const ch = new BroadcastChannel("snitch-room-" + room);
  ch.onmessage = (e) => on(e.data as Msg);
  return { send: (m) => ch.postMessage(m), close: () => ch.close() };
}

/** A WebSocket that comes back by itself and holds what you send while it's away. */
function socket(url: string, on: (m: Msg) => void, opts: { reopened?: () => void }): Net {
  let ws: WebSocket | null = null;
  let closed = false;
  let opened = false;
  let tries = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const outbox: string[] = [];

  const dial = () => {
    if (closed) return;
    const s = new WebSocket(url);
    ws = s;
    s.onopen = () => {
      tries = 0;
      while (outbox.length) s.send(outbox.shift()!);
      if (opened) opts.reopened?.();
      opened = true;
    };
    s.onmessage = (e) => {
      try {
        on(JSON.parse(e.data as string) as Msg);
      } catch {
        /* not ours */
      }
    };
    s.onclose = (e) => {
      if (ws !== s || closed) return;
      // 4000: this tab opened a newer socket for the same room; that one carries on
      if (e.code === 4000) return;
      const wait = Math.min(10_000, 500 * 2 ** tries++);
      timer = setTimeout(dial, wait);
    };
  };
  dial();

  return {
    send(m) {
      const data = JSON.stringify(m);
      if (ws?.readyState === WebSocket.OPEN) ws.send(data);
      else if (outbox.length < 50) outbox.push(data);
    },
    close() {
      closed = true;
      clearTimeout(timer);
      ws?.close(1000, "left");
      ws = null;
    },
  };
}

/** Stable per tab, different in every tab. */
export const me = (() => {
  try {
    const k = "snitch:tab";
    const v = sessionStorage.getItem(k) ?? Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem(k, v);
    return v;
  } catch {
    return Math.random().toString(36).slice(2, 10);
  }
})();

export const newRoomCode = () => Math.random().toString(36).slice(2, 7).toUpperCase();
