import type {
  Instant,
  Override,
  RotationLayer,
  Schedule,
  UserId,
} from "../domain/types.js";
import {
  DailyStrategy,
  WeeklyStrategy,
  makeFollowTheSunStrategy,
  type RotationStrategy,
} from "./strategies.js";

export interface ResolveContext {
  /** Map of userId → IANA tz, needed for followTheSun. Optional for other strategies. */
  tzByUser?: Record<UserId, string>;
}

/**
 * Pure resolver: given a schedule, an instant, and (optionally) context,
 * returns the on-call user for that instant. Layers are evaluated in order;
 * the first layer that resolves a non-null user wins. Throws if no layer
 * resolves — callers should treat that as a misconfiguration.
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
 * Same as `whoIsOnCall` but also considers overrides. Overrides win over
 * rotation for their time window. If an override is active at the instant,
 * its userId is returned; otherwise we fall back to the rotation.
 */
export function whoIsOnCallWithOverrides(
  schedule: Schedule,
  overrides: Override[],
  instant: Instant,
  ctx: ResolveContext = {},
): UserId {
  const active = overrides.find(
    (o) => o.scheduleId === schedule.id && isActive(o, instant),
  );
  if (active) return active.userId;
  return whoIsOnCall(schedule, instant, ctx);
}

function isActive(override: Override, instant: Instant): boolean {
  const t = new Date(instant.iso).getTime();
  const s = new Date(override.startsAtIso).getTime();
  const e = new Date(override.endsAtIso).getTime();
  if (Number.isNaN(t) || Number.isNaN(s) || Number.isNaN(e)) return false;
  return t >= s && t < e;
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
