import { describe, expect, it } from "vitest";
import { allow, allowedOrigin, route } from "../src/route";

const msg = (m: object) => JSON.stringify(m);

describe("route", () => {
  it("makes the first lobby sender the host and broadcasts the lobby", () => {
    const r = route(msg({ k: "lobby", from: "hostAAAA", seats: [] }), "hostAAAA", null);
    expect(r.host).toBe("hostAAAA");
    expect(r.route).toEqual({ others: true });
  });

  it("sends a role only to the player it names", () => {
    expect(route(msg({ k: "role", from: "hostAAAA", to: "guestBBB", snitch: true }), "hostAAAA", "hostAAAA").route).toEqual({ to: "guestBBB" });
  });

  it("sends a sealed word only to the host", () => {
    expect(route(msg({ k: "word", from: "guestBBB", job: 0, seat: 1, talk: true }), "guestBBB", "hostAAAA").route).toEqual({ host: "hostAAAA" });
  });

  it("drops a word before there is a host", () => {
    expect(route(msg({ k: "word", from: "guestBBB" }), "guestBBB", null).route).toHaveProperty("drop");
  });

  it("broadcasts what guests send to everyone else", () => {
    expect(route(msg({ k: "take", from: "guestBBB", seat: 2, name: "Ola" }), "guestBBB", "hostAAAA").route).toEqual({ others: true });
    expect(route(msg({ k: "hello", from: "guestBBB", name: "Ola" }), "guestBBB", "hostAAAA").route).toEqual({ others: true });
  });

  it("stops a guest pretending to be the host", () => {
    for (const k of ["lobby", "role", "ask", "feed", "end"]) expect(route(msg({ k, from: "guestBBB", to: "guestCCC" }), "guestBBB", "hostAAAA").route).toHaveProperty("drop");
  });

  it("stops a message claiming to be from someone else", () => {
    expect(route(msg({ k: "take", from: "hostAAAA", seat: 0 }), "guestBBB", "hostAAAA").route).toEqual({ drop: "from someone else" });
  });

  it("drops junk", () => {
    for (const raw of ["nope", "[]", "null", msg({ from: "guestBBB" }), "x".repeat(5000)]) expect(route(raw, "guestBBB", "hostAAAA").route).toHaveProperty("drop");
    expect(route(msg({ k: "role", from: "hostAAAA", to: "../../x" }), "hostAAAA", "hostAAAA").route).toHaveProperty("drop");
  });

  it("keeps the first host when a later lobby arrives from someone else", () => {
    const r = route(msg({ k: "lobby", from: "guestBBB" }), "guestBBB", "hostAAAA");
    expect(r.host).toBe("hostAAAA");
    expect(r.route).toHaveProperty("drop");
  });
});

describe("allow", () => {
  it("lets 20 messages a second through and no more", () => {
    const s = { start: 0, count: 0 };
    const results = Array.from({ length: 25 }, () => allow(s, 500));
    expect(results.filter(Boolean)).toHaveLength(20);
    expect(allow(s, 1600)).toBe(true);
  });
});

describe("allowedOrigin", () => {
  it("accepts only listed sites", () => {
    const list = "https://snitch-bne.pages.dev, http://localhost:5199";
    expect(allowedOrigin("https://snitch-bne.pages.dev", list)).toBe(true);
    expect(allowedOrigin("http://localhost:5199", list)).toBe(true);
    expect(allowedOrigin("https://evil.example", list)).toBe(false);
    expect(allowedOrigin(null, list)).toBe(false);
  });
});
