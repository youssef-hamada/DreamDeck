import { describe, it, expect } from "vitest";
import { DailyStrategy } from "../strategies";
import type { RotationLayer } from "../../domain/types.js";

const DAY = 24 * 60 * 60 * 1000;

function layer(overrides: Partial<RotationLayer> = {}): RotationLayer {
  return {
    id: "l1",
    strategy: "daily",
    memberIds: ["alice", "bob", "carol"],
    handoffIso: "2024-01-01T00:00:00.000Z",
    tz: "UTC",
    ...overrides,
  };
}

describe("DailyStrategy", () => {
  const strat = new DailyStrategy();

  it("returns first member at handoff", () => {
    expect(strat.resolve(layer(), new Date("2024-01-01T00:00:00.000Z"))).toBe(
      "alice",
    );
  });

  it("returns null before handoff", () => {
    expect(
      strat.resolve(layer(), new Date("2023-12-31T23:59:59.999Z")),
    ).toBeNull();
  });

  it("rotates each day", () => {
    expect(strat.resolve(layer(), new Date("2024-01-02T00:00:00.000Z"))).toBe(
      "bob",
    );
    expect(strat.resolve(layer(), new Date("2024-01-03T00:00:00.000Z"))).toBe(
      "carol",
    );
    expect(strat.resolve(layer(), new Date("2024-01-04T00:00:00.000Z"))).toBe(
      "alice",
    );
  });

  it("keeps same member just before midnight", () => {
    expect(strat.resolve(layer(), new Date("2024-01-01T23:59:59.999Z"))).toBe(
      "alice",
    );
  });

  it("returns null for empty layer", () => {
    expect(
      strat.resolve(
        layer({ memberIds: [] }),
        new Date("2024-01-01T00:00:00.000Z"),
      ),
    ).toBeNull();
  });

  it("wraps many days later via modulo", () => {
    const at = new Date(
      new Date("2024-01-01T00:00:00.000Z").getTime() + 10 * DAY,
    );
    // 10 % 3 = 1 -> bob
    expect(strat.resolve(layer(), at)).toBe("bob");
  });
});
