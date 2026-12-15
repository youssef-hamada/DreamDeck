import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { whoIsOnCallWithOverrides } from "../resolve";
import type { Schedule, Override } from "../../domain/types";

/**
 * Property-based testing (fast-check).
 * We assert the invariant: for ANY valid schedule, ANY set of overrides, and
 * ANY instant, `whoIsOnCallWithOverrides` either throws or returns exactly ONE userId.
 * It must NEVER return undefined, null, or multiple users.
 */

// Generator for a valid Schedule
const scheduleArb = fc.record({
  id: fc.uuid(),
  name: fc.string(),
  layers: fc.array(
    fc.record({
      id: fc.uuid(),
      strategy: fc.constantFrom("weekly", "daily"),
      memberIds: fc.array(fc.uuid(), { minLength: 1, maxLength: 5 }),
      handoffIso: fc.constant("2024-01-01T00:00:00.000Z"),
      tz: fc.constant("UTC"),
    }),
    { minLength: 1, maxLength: 3 },
  ),
}) as fc.Arbitrary<Schedule>;

// Generator for an Override
const overrideArb = (scheduleId: string) =>
  fc.record({
    id: fc.uuid(),
    scheduleId: fc.constant(scheduleId),
    userId: fc.uuid(),
    startsAtIso: fc.constant("2024-01-01T00:00:00.000Z"),
    endsAtIso: fc.constant("2024-01-02T00:00:00.000Z"),
  }) as fc.Arbitrary<Override>;

describe("Engine Invariants (Property-Based)", () => {
  it("returns exactly one user, or throws (never undefined/null/multiple)", () => {
    fc.assert(
      fc.property(
        scheduleArb,
        fc.date({
          min: new Date("2024-01-01T00:00:00Z"),
          max: new Date("2025-01-01T00:00:00Z"),
          noInvalidDate: true,
        }),
        (schedule, at) => {
          if (isNaN(at.getTime())) return;
          const instant = { iso: at.toISOString() };
          // Generate some overrides for this schedule
          const overrides = fc.sample(overrideArb(schedule.id), 3);

          try {
            const user = whoIsOnCallWithOverrides(schedule, overrides, instant);
            // If it didn't throw, it must be a valid string ID
            expect(typeof user).toBe("string");
            expect(user.length).toBeGreaterThan(0);
          } catch (err: any) {
            // If it threw, it MUST be because no layer resolved (valid failure)
            expect(err.message).toContain("No on-call user resolved");
          }
        },
      ),
    );
  });

  it("override always wins over rotation if it overlaps the instant", () => {
    fc.assert(
      fc.property(
        scheduleArb,
        // Ensure fast-check does not generate an invalid Date (new Date(NaN))
        fc.date({
          min: new Date("2024-01-01T00:00:00Z"),
          max: new Date("2024-01-01T23:59:59Z"),
          noInvalidDate: true,
        }),
        (schedule, at) => {
          // Defensive guard: if somehow still invalid, skip this run
          if (isNaN(at.getTime())) return;

          const instant = { iso: at.toISOString() };
          const overrideUserId = "override-user-id";

          const override: Override = {
            id: "o1",
            scheduleId: schedule.id,
            userId: overrideUserId,
            startsAtIso: "2024-01-01T00:00:00.000Z",
            endsAtIso: "2024-01-02T00:00:00.000Z",
          };

          try {
            const user = whoIsOnCallWithOverrides(
              schedule,
              [override],
              instant,
            );
            expect(user).toBe(overrideUserId);
          } catch (err: unknown) {
            const message = err instanceof Error ? err.message : String(err);
            throw new Error(
              "Expected override to resolve, but engine threw: " + message,
            );
          }
        },
      ),
    );
  });
});
