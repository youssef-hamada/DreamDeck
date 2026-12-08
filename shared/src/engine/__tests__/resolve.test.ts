import { describe, it, expect } from "vitest";
import { whoIsOnCall, whoIsOnCallWithOverrides } from "../resolve.js";
import type { Override, Schedule } from "../../domain/types.js";

function schedule(): Schedule {
  return {
    id: "s1",
    name: "Primary",
    layers: [
      {
        id: "l0",
        strategy: "weekly",
        memberIds: ["alice", "bob"],
        handoffIso: "2024-01-01T00:00:00.000Z",
        tz: "UTC",
      },
      {
        id: "l1",
        strategy: "daily",
        memberIds: ["carol", "dave"],
        handoffIso: "2024-01-01T00:00:00.000Z",
        tz: "UTC",
      },
    ],
  };
}

describe("whoIsOnCall", () => {
  it("uses the first layer that resolves", () => {
    const s = schedule();
    expect(whoIsOnCall(s, { iso: "2024-01-01T00:00:00.000Z" })).toBe("alice");
  });

  it("falls through to the next layer when the first returns null (pre-handoff)", () => {
    // Move layer 0 handoff later so it returns null at this instant,
    // then layer 1 (handoff earlier) should win.
    const s = schedule();
    s.layers[0].handoffIso = "2024-02-01T00:00:00.000Z"; // layer 0 not yet active
    s.layers[1].handoffIso = "2024-01-01T00:00:00.000Z";
    expect(whoIsOnCall(s, { iso: "2024-01-15T00:00:00.000Z" })).toBe("carol");
  });

  it("throws when no layer resolves", () => {
    const s = schedule();
    s.layers[0].handoffIso = "2024-02-01T00:00:00.000Z";
    s.layers[1].handoffIso = "2024-02-01T00:00:00.000Z";
    expect(() => whoIsOnCall(s, { iso: "2024-01-15T00:00:00.000Z" })).toThrow();
  });

  it("throws on an invalid instant", () => {
    expect(() => whoIsOnCall(schedule(), { iso: "not-a-date" })).toThrow();
  });
});

describe("whoIsOnCallWithOverrides", () => {
  const ovr = (over: Partial<Override> = {}): Override => ({
    id: "o1",
    scheduleId: "s1",
    userId: "zoe",
    startsAtIso: "2024-01-01T00:00:00.000Z",
    endsAtIso: "2024-01-02T00:00:00.000Z",
    ...over,
  });

  it("returns the override user when active", () => {
    expect(
      whoIsOnCallWithOverrides(schedule(), [ovr()], {
        iso: "2024-01-01T12:00:00.000Z",
      }),
    ).toBe("zoe");
  });

  it("falls back to rotation when no override is active", () => {
    expect(
      whoIsOnCallWithOverrides(schedule(), [ovr()], {
        iso: "2024-01-05T00:00:00.000Z",
      }),
    ).toBe("alice");
  });

  it("ignores overrides for other schedules", () => {
    const foreign = ovr({ scheduleId: "other" });
    expect(
      whoIsOnCallWithOverrides(schedule(), [foreign], {
        iso: "2024-01-01T12:00:00.000Z",
      }),
    ).toBe("alice");
  });

  it("treats end as exclusive", () => {
    expect(
      whoIsOnCallWithOverrides(schedule(), [ovr()], {
        iso: "2024-01-02T00:00:00.000Z",
      }),
    ).toBe("alice");
  });
});
