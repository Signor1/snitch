import { DurableObject } from "cloudflare:workers";
import { allow, allowedOrigin, CODE, ME, route } from "./route";

// SNITCH practice-room relay. Phones open a WebSocket at /room/:code?me=<id>; one Durable Object per room
// passes messages between them (rules in route.ts). It never reads the game: practice rooms keep their
// secrets in the host's browser. On-chain rooms don't use this; they talk to the contract.

export interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  ALLOWED_ORIGINS?: string;
}

const MAX_SOCKETS = 12;
const IDLE_MS = 6 * 60 * 60 * 1000;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/health") return new Response("ok");
    const m = url.pathname.match(/^\/room\/([^/]+)$/);
    if (!m) return new Response("not found", { status: 404 });
    const code = m[1];
    const me = url.searchParams.get("me") ?? "";
    if (!CODE.test(code) || !ME.test(me)) return new Response("bad room or player", { status: 400 });
    if (req.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response("websocket only", { status: 426 });
    if (!allowedOrigin(req.headers.get("Origin"), env.ALLOWED_ORIGINS)) return new Response("forbidden", { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req);
  },
};

interface Tag {
  me: string;
  start: number;
  count: number;
}

export class Room extends DurableObject<Env> {
  private host: string | null | undefined;
  private alarmSetAt = 0;

  private async hostId() {
    if (this.host === undefined) this.host = (await this.ctx.storage.get<string>("host")) ?? null;
    return this.host;
  }

  private async keepAlive() {
    // push the idle alarm back, at most once a minute (each set is a storage write)
    const now = Date.now();
    if (now - this.alarmSetAt < 60_000) return;
    this.alarmSetAt = now;
    await this.ctx.storage.setAlarm(now + IDLE_MS);
  }

  async fetch(req: Request): Promise<Response> {
    const me = new URL(req.url).searchParams.get("me")!;
    // a reconnecting tab replaces its old socket instead of counting twice
    for (const old of this.ctx.getWebSockets(me)) old.close(4000, "replaced");
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return new Response("room full", { status: 503 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [me]);
    server.serializeAttachment({ me, start: 0, count: 0 } satisfies Tag);
    await this.keepAlive();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    if (typeof data !== "string") return;
    const tag = ws.deserializeAttachment() as Tag;
    if (!allow(tag, Date.now())) return void ws.close(4008, "slow down");
    ws.serializeAttachment(tag);

    const before = await this.hostId();
    const { route: r, host } = route(data, tag.me, before);
    if (host !== before) {
      this.host = host;
      await this.ctx.storage.put("host", host);
    }
    if ("drop" in r) return;
    const targets = "to" in r ? this.ctx.getWebSockets(r.to) : "host" in r ? this.ctx.getWebSockets(r.host) : this.ctx.getWebSockets().filter((s) => s !== ws);
    for (const t of targets) {
      try {
        t.send(data);
      } catch {
        /* closing socket */
      }
    }
    await this.keepAlive();
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string) {
    try {
      ws.close(code, reason);
    } catch {
      /* already closed */
    }
  }

  async alarm() {
    // nobody has spoken for six hours: forget the room
    if (this.ctx.getWebSockets().length) return void (await this.ctx.storage.setAlarm(Date.now() + IDLE_MS));
    await this.ctx.storage.deleteAll();
    this.host = undefined;
  }
}
