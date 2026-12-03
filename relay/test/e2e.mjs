// End-to-end check against a running relay: `npm run dev` in one terminal, `npm run e2e` in another.
// RELAY=http://localhost:8787 by default.
const BASE = (process.env.RELAY ?? "http://localhost:8787").replace(/^http/, "ws");
const ORIGIN = "http://localhost:5199";
const code = "E2E" + Math.random().toString(36).slice(2, 6).toUpperCase();

const open = (me, origin = ORIGIN, room = code) =>
  new Promise((resolve, reject) => {
    const ws = new WebSocket(`${BASE}/room/${room}?me=${me}`, { headers: { Origin: origin } });
    ws.got = [];
    ws.onmessage = (e) => ws.got.push(JSON.parse(e.data));
    ws.onopen = () => resolve(ws);
    ws.onerror = () => reject(new Error(`could not open ${me}`));
  });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const send = (ws, m) => ws.send(JSON.stringify(m));
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failed++;
};

const host = await open("hostAAAA");
const ann = await open("guestBBB");
const ben = await open("guestCCC");

send(host, { k: "lobby", from: "hostAAAA", host: "hostAAAA", hostName: "Host", chapter: 1, difficulty: 0, seats: [null, null], started: false });
await wait(300);
check(ann.got.some((m) => m.k === "lobby") && ben.got.some((m) => m.k === "lobby"), "lobby reaches every guest");

send(ann, { k: "hello", from: "guestBBB", name: "Ann" });
await wait(300);
check(host.got.some((m) => m.k === "hello" && m.from === "guestBBB"), "a guest's hello reaches the host");

send(host, { k: "role", from: "hostAAAA", to: "guestBBB", snitch: true });
await wait(300);
check(ann.got.some((m) => m.k === "role"), "a role reaches the player it names");
check(!ben.got.some((m) => m.k === "role"), "another player does not see that role");

send(ann, { k: "word", from: "guestBBB", job: 0, seat: 0, talk: true });
await wait(300);
check(host.got.some((m) => m.k === "word"), "a sealed word reaches the host");
check(!ben.got.some((m) => m.k === "word"), "other players do not see a sealed word");

const before = ann.got.length;
send(ben, { k: "lobby", from: "guestCCC", host: "guestCCC", hostName: "Fake", chapter: 1, difficulty: 0, seats: [], started: true });
send(ben, { k: "take", from: "hostAAAA", seat: 0, name: "spoof" });
await wait(300);
check(ann.got.length === before && !host.got.some((m) => m.name === "spoof"), "a guest can't pose as the host or as someone else");

let blocked = false;
try {
  await open("evilDDDD", "https://evil.example");
} catch {
  blocked = true;
}
check(blocked, "a socket from another site is refused");

const extra = [];
for (let i = 0; i < 9; i++) extra.push(await open(`extra${i}xx`));
let full = false;
try {
  await open("extraZZZ");
} catch {
  full = true;
}
check(full, "the 13th player is turned away");

for (const s of [host, ann, ben, ...extra]) s.close();
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
process.exit(failed ? 1 : 0);
