import { describe, expect, it } from "vitest";
import { board } from "./board";
import type { Evidence } from "./suspicion";

const crew = ["Ash", "Juno", "Gage", "Lola"].map((name, id) => ({ id, name }));

describe("the case board", () => {
  it("starts empty", () => {
    const b = board(crew, []);
    expect(b.jobs).toEqual([]);
    expect(b.rows.every((r) => !r.suspect)).toBe(true);
    expect(b.summary).toMatch(/Nothing yet/);
  });

  it("clears nobody after a clean job", () => {
    const b = board(crew, [{ kind: "job", team: [0, 1], tipped: false }]);
    expect(b.rows.map((r) => r.went)).toEqual([[true], [true], [false], [false]]);
    expect(b.rows.some((r) => r.suspect)).toBe(false);
    expect(b.summary).toMatch(/doesn't clear anyone/);
  });

  it("names the crew of the job the police knew about", () => {
    const log: Evidence[] = [
      { kind: "job", team: [0, 1], tipped: false },
      { kind: "job", team: [2, 3], tipped: true },
    ];
    const b = board(crew, log);
    expect(b.rows.filter((r) => r.suspect).map((r) => r.name)).toEqual(["Gage", "Lola"]);
    expect(b.summary).toBe("Police came on job 2. Gage and Lola were on that crew.");
  });

  it("narrows to whoever was on every police job", () => {
    const log: Evidence[] = [
      { kind: "job", team: [2, 3], tipped: true },
      { kind: "job", team: [1, 2], tipped: true },
    ];
    const b = board(crew, log);
    expect(b.rows.filter((r) => r.suspect).map((r) => r.name)).toEqual(["Gage"]);
    expect(b.summary).toMatch(/Gage was on every one of them/);
  });

  it("says when nobody fits: one police night was bad luck", () => {
    const b = board(crew, [
      { kind: "job", team: [0, 1], tipped: true },
      { kind: "job", team: [2, 3], tipped: true },
    ]);
    expect(b.rows.some((r) => r.suspect)).toBe(false);
    expect(b.summary).toMatch(/bad luck/);
  });

  it("takes follows into account", () => {
    const log: Evidence[] = [
      { kind: "job", team: [2, 3], tipped: true },
      { kind: "tail", member: 3, seen: false },
      { kind: "rumour", member: 0, seen: true },
    ];
    const b = board(crew, log);
    const row = (n: string) => b.rows.find((r) => r.name === n)!;
    expect(row("Lola").sighting).toBe("clear");
    expect(row("Lola").suspect).toBe(false);
    expect(row("Gage").suspect).toBe(true);
    expect(row("Ash").suspect).toBe(true);
    expect(b.summary).toBe("Police came on job 1. Gage was on that crew. Ash was seen near the precinct.");
  });

  it("stops suspecting everyone once the snitch is caught", () => {
    const b = board(crew, [
      { kind: "job", team: [2, 3], tipped: true },
      { kind: "accuse", member: 2, right: true },
    ]);
    expect(b.rows.some((r) => r.suspect)).toBe(false);
    expect(b.rows[2].called).toBe("right");
  });
});
