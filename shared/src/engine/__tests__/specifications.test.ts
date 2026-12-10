import { describe, it, expect } from "vitest";
import {
  OverrideIsActive,
  OverrideBelongsToSchedule,
  AndSpecification,
  OrSpecification,
} from "../specifications";
import type { Override } from "../../domain/types";

const mockOverride: Override = {
  id: "o1",
  scheduleId: "s1",
  userId: "u1",
  startsAtIso: "2024-01-01T10:00:00.000Z",
  endsAtIso: "2024-01-01T12:00:00.000Z",
};

describe("Specifications", () => {
  describe("OverrideIsActive", () => {
    it("is true inside the window", () => {
      expect(
        new OverrideIsActive("2024-01-01T11:00:00.000Z").isSatisfiedBy(
          mockOverride,
        ),
      ).toBe(true);
    });

    it("is true at the start boundary (inclusive)", () => {
      expect(
        new OverrideIsActive("2024-01-01T10:00:00.000Z").isSatisfiedBy(
          mockOverride,
        ),
      ).toBe(true);
    });

    it("is false at the end boundary (exclusive)", () => {
      expect(
        new OverrideIsActive("2024-01-01T12:00:00.000Z").isSatisfiedBy(
          mockOverride,
        ),
      ).toBe(false);
    });

    it("is false outside the window", () => {
      expect(
        new OverrideIsActive("2024-01-01T09:59:59.000Z").isSatisfiedBy(
          mockOverride,
        ),
      ).toBe(false);
      expect(
        new OverrideIsActive("2024-01-01T12:00:01.000Z").isSatisfiedBy(
          mockOverride,
        ),
      ).toBe(false);
    });

    it("is false for invalid dates", () => {
      expect(new OverrideIsActive("invalid").isSatisfiedBy(mockOverride)).toBe(
        false,
      );
    });
  });

  describe("OverrideBelongsToSchedule", () => {
    it("matches the correct schedule ID", () => {
      expect(
        new OverrideBelongsToSchedule("s1").isSatisfiedBy(mockOverride),
      ).toBe(true);
    });

    it("rejects other schedule IDs", () => {
      expect(
        new OverrideBelongsToSchedule("s2").isSatisfiedBy(mockOverride),
      ).toBe(false);
    });
  });

  describe("Composite Specifications", () => {
    it("AndSpecification requires both to be true", () => {
      const spec = new AndSpecification(
        new OverrideBelongsToSchedule("s1"),
        new OverrideIsActive("2024-01-01T11:00:00.000Z"),
      );
      expect(spec.isSatisfiedBy(mockOverride)).toBe(true);

      const falseSpec = new AndSpecification(
        new OverrideBelongsToSchedule("s2"),
        new OverrideIsActive("2024-01-01T11:00:00.000Z"),
      );
      expect(falseSpec.isSatisfiedBy(mockOverride)).toBe(false);
    });

    it("OrSpecification requires at least one to be true", () => {
      const spec = new OrSpecification(
        new OverrideBelongsToSchedule("s2"), // false
        new OverrideIsActive("2024-01-01T11:00:00.000Z"), // true
      );
      expect(spec.isSatisfiedBy(mockOverride)).toBe(true);
    });
  });
});
