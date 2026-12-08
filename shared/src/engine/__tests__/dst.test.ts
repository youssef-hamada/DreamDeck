import { describe, it, expect } from "vitest";
import { WeeklyStrategy } from "../strategies";
import {
  getUtcOffsetMinutes,
  addWeeksZoned,
  toZonedIso,
  isDstTransitionBetween,
} from "../time";
import type { RotationLayer } from "../../domain/types";

function layer(overrides: Partial<RotationLayer> = {}): RotationLayer {
  return {
    id: "l1",
    strategy: "weekly",
    memberIds: ["alice", "bob"],
    handoffIso: "2024-03-04T14:00:00.000Z", // Mon 09:00 EST
    tz: "America/New_York",
    ...overrides,
  };
}

describe("DST: US spring forward (2024-03-10)", () => {
  const strat = new WeeklyStrategy();

  it("offset changes from -300 (EST) to -240 (EDT) on 2024-03-10", () => {
    const before = new Date("2024-03-10T06:59:00.000Z");
    const after = new Date("2024-03-10T07:01:00.000Z");
    expect(getUtcOffsetMinutes(before, "America/New_York")).toBe(-300);
    expect(getUtcOffsetMinutes(after, "America/New_York")).toBe(-240);
  });

  it("the on-call user does NOT change across the spring-forward boundary", () => {
    // Weekly handoff is Mon 2024-03-04 14:00 UTC (09:00 EST).
    // The DST transition is Sun 2024-03-10 at 07:00 UTC (02:00 -> 03:00 EST->EDT).
    // A week later is Mon 2024-03-11 13:00 UTC (09:00 EDT, because clocks moved).
    const beforeTransition = new Date("2024-03-09T12:00:00.000Z");
    const afterTransition = new Date("2024-03-10T12:00:00.000Z");
    expect(strat.resolve(layer(), beforeTransition)).toBe("alice");
    expect(strat.resolve(layer(), afterTransition)).toBe("alice");
  });

  it("handoff at the next Monday week is still exactly 7*24h in UTC", () => {
    // Handoff + 1 week = 2024-03-11T14:00Z (now 10:00 EDT by wall clock, but
    // the rotation window is defined in UTC duration, so bob starts here).
    const nextHandoff = new Date("2024-03-11T14:00:00.000Z");
    expect(strat.resolve(layer(), nextHandoff)).toBe("bob");
  });
});

describe("DST: US fall back (2024-11-03)", () => {
  const strat = new WeeklyStrategy();

  it("offset changes from -240 (EDT) to -300 (EST) on 2024-11-03", () => {
    const before = new Date("2024-11-03T05:59:00.000Z");
    const after = new Date("2024-11-03T06:01:00.000Z");
    expect(getUtcOffsetMinutes(before, "America/New_York")).toBe(-240);
    expect(getUtcOffsetMinutes(after, "America/New_York")).toBe(-300);
  });

  it("the on-call user does NOT change across the fall-back boundary", () => {
    // Handoff Mon 2024-10-28 13:00 UTC (09:00 EDT).
    const l = layer({ handoffIso: "2024-10-28T13:00:00.000Z" });
    const beforeTransition = new Date("2024-11-02T12:00:00.000Z");
    const afterTransition = new Date("2024-11-03T12:00:00.000Z");
    expect(strat.resolve(l, beforeTransition)).toBe("alice");
    expect(strat.resolve(l, afterTransition)).toBe("alice");
  });
});

describe("DST: Europe/London changeover", () => {
  it("London moves from GMT to BST on 2024-03-31", () => {
    const before = new Date("2024-03-31T00:59:00.000Z");
    const after = new Date("2024-03-31T01:01:00.000Z");
    expect(getUtcOffsetMinutes(before, "Europe/London")).toBe(0);
    expect(getUtcOffsetMinutes(after, "Europe/London")).toBe(60);
    expect(isDstTransitionBetween(before, after, "Europe/London")).toBe(true);
  });

  it("London moves back from BST to GMT on 2024-10-27", () => {
    const before = new Date("2024-10-27T00:59:00.000Z");
    const after = new Date("2024-10-27T01:01:00.000Z");
    expect(getUtcOffsetMinutes(before, "Europe/London")).toBe(60);
    expect(getUtcOffsetMinutes(after, "Europe/London")).toBe(0);
  });
});

describe("time helpers", () => {
  it("addWeeksZoned advances exactly N*7 days in UTC", () => {
    const at = new Date("2024-01-01T00:00:00.000Z");
    expect(addWeeksZoned(at, 1).toISOString()).toBe("2024-01-08T00:00:00.000Z");
    expect(addWeeksZoned(at, 0).toISOString()).toBe(at.toISOString());
  });

  it("toZonedIso renders the wall clock in the given tz", () => {
    const at = new Date("2024-03-10T12:00:00.000Z");
    // 12:00Z in March -> 08:00 EDT
    expect(toZonedIso(at, "America/New_York")).toContain("08:00:00");
    // 12:00Z in March -> 12:00 GMT
    expect(toZonedIso(at, "Europe/London")).toContain("12:00:00");
  });
});
