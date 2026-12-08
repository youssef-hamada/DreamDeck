import { describe, it, expect } from "vitest";
import { isWorkingHours, makeFollowTheSunStrategy } from "../strategies";
import type { RotationLayer } from "../../domain/types.js";

function layer(overrides: Partial<RotationLayer> = {}): RotationLayer {
  return {
    id: "l1",
    strategy: "followTheSun",
    memberIds: ["alice", "bob"],
    handoffIso: "2024-01-01T00:00:00.000Z",
    tz: "UTC",
    ...overrides,
  };
}

describe("isWorkingHours", () => {
  it("is true at 09:00 and false at 17:00 in the given tz", () => {
    // 2024-01-15T09:00:00Z is 09:00 UTC
    expect(isWorkingHours(new Date("2024-01-15T09:00:00.000Z"), "UTC")).toBe(
      true,
    );
    expect(isWorkingHours(new Date("2024-01-15T17:00:00.000Z"), "UTC")).toBe(
      false,
    );
    expect(isWorkingHours(new Date("2024-01-15T12:00:00.000Z"), "UTC")).toBe(
      true,
    );
    expect(isWorkingHours(new Date("2024-01-15T03:00:00.000Z"), "UTC")).toBe(
      false,
    );
  });

  it("respects DST (Europe/London in July is UTC+1)", () => {
    // 08:30 UTC in July = 09:30 London (BST) -> working hours
    expect(
      isWorkingHours(new Date("2024-07-15T08:30:00.000Z"), "Europe/London"),
    ).toBe(true);
    // 08:30 UTC in January = 08:30 London (GMT) -> not working hours
    expect(
      isWorkingHours(new Date("2024-01-15T08:30:00.000Z"), "Europe/London"),
    ).toBe(false);
  });
});

describe("FollowTheSunStrategy", () => {
  const tzByUser = { alice: "America/New_York", bob: "Asia/Tokyo" };
  const strat = makeFollowTheSunStrategy(tzByUser);

  it("picks a member who is in working hours", () => {
    // 2024-01-15T14:00:00Z = 09:00 New York (EST) -> alice
    const at = new Date("2024-01-15T14:00:00.000Z");
    expect(strat.resolve(layer(), at)).toBe("alice");
  });

  it("picks the other member when the first is asleep", () => {
    // 2024-01-15T01:00:00Z = 10:00 Tokyo -> bob
    const at = new Date("2024-01-15T01:00:00.000Z");
    expect(strat.resolve(layer(), at)).toBe("bob");
  });

  it("returns null before handoff", () => {
    const at = new Date("2023-12-31T23:00:00.000Z");
    expect(strat.resolve(layer(), at)).toBeNull();
  });

  it("returns null when nobody is in working hours", () => {
    // 2024-01-15T04:00:00Z = 23:00 NY, 13:00 Tokyo -> bob actually works
    // Pick 2024-01-15T20:00:00Z = 15:00 NY (alice works)
    // Choose 2024-01-15T11:00:00Z = 06:00 NY, 20:00 Tokyo -> nobody
    expect(
      strat.resolve(layer(), new Date("2024-01-15T11:00:00.000Z")),
    ).toBeNull();
  });
});
