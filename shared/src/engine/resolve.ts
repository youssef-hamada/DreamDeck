import type {
  Instant,
  Override,
  RotationLayer,
  Schedule,
  UserId,
} from "../domain/types";
import {
  DailyStrategy,
  WeeklyStrategy,
  makeFollowTheSunStrategy,
  type RotationStrategy,
} from "./strategies";
import {
  AndSpecification,
  OverrideBelongsToSchedule,
  OverrideIsActive,
} from "./specifications";

export interface ResolveContext {
  /** Map of userId → IANA tz, needed for followTheSun. Optional for other strategies. */
  tzByUser?: Record<UserId, string>;
}

/**
 * Pure resolver: given a schedule and an instant, returns the on-call user.
 * Layers are evaluated in order; the first layer that resolves a non-null user wins.
 * Throws if no layer resolves.
 */
export function whoIsOnCall(
  schedule: Schedule,
  instant: Instant,
  ctx: ResolveContext = {},
): UserId {
  const at = new Date(instant.iso);
  if (Number.isNaN(at.getTime())) {
    throw new Error(`Invalid instant: ${instant.iso}`);
  }

  const strategies = buildStrategies(ctx);

  for (const layer of schedule.layers) {
    const strat = strategies[layer.strategy];
    if (!strat) continue;
    const userId = strat.resolve(layer, at);
    if (userId) return userId;
  }
  throw new Error(
    `No on-call user resolved for schedule ${schedule.id} at ${instant.iso}`,
  );
}

/**
 * Same as `whoIsOnCall` but considers overrides first.
 * Precedence: Active Override > Rotation.
 */
export function whoIsOnCallWithOverrides(
  schedule: Schedule,
  overrides: Override[],
  instant: Instant,
  ctx: ResolveContext = {},
): UserId {
  // Use Specification pattern to find a valid override
  const activeOverrideSpec = new AndSpecification<Override>(
    new OverrideBelongsToSchedule(schedule.id),
    new OverrideIsActive(instant.iso),
  );

  const active = overrides.find((o) => activeOverrideSpec.isSatisfiedBy(o));
  if (active) return active.userId;

  return whoIsOnCall(schedule, instant, ctx);
}

function buildStrategies(
  ctx: ResolveContext,
): Record<RotationLayer["strategy"], RotationStrategy | undefined> {
  return {
    weekly: new WeeklyStrategy(),
    daily: new DailyStrategy(),
    followTheSun: ctx.tzByUser
      ? makeFollowTheSunStrategy(ctx.tzByUser)
      : undefined,
  };
}
