import type { RotationLayer, UserId } from "../domain/types.js";

/**
 * A rotation strategy resolves which member of a layer is on-call at a given
 * instant. Implementations MUST be pure: no I/O, no ambient clock, no globals.
 * Returning `null` means "this layer has no opinion for this instant" and the
 * resolver moves on to the next layer.
 */
export interface RotationStrategy {
  readonly kind: string;
  resolve(layer: RotationLayer, at: Date): UserId | null;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * WeeklyStrategy rotates through `layer.memberIds` once per week, anchored at
 * `layer.handoffIso`. Returns null before the handoff instant.
 */
export class WeeklyStrategy implements RotationStrategy {
  readonly kind = "weekly";

  resolve(layer: RotationLayer, at: Date): UserId | null {
    if (layer.memberIds.length === 0) return null;
    const handoff = new Date(layer.handoffIso).getTime();
    if (Number.isNaN(handoff)) return null;
    const now = at.getTime();
    if (now < handoff) return null;
    const weeks = Math.floor((now - handoff) / WEEK_MS);
    return layer.memberIds[weeks % layer.memberIds.length] ?? null;
  }
}

/**
 * DailyStrategy rotates through `layer.memberIds` once per day, anchored at
 * `layer.handoffIso`. Returns null before the handoff instant.
 */
export class DailyStrategy implements RotationStrategy {
  readonly kind = "daily";

  resolve(layer: RotationLayer, at: Date): UserId | null {
    if (layer.memberIds.length === 0) return null;
    const handoff = new Date(layer.handoffIso).getTime();
    if (Number.isNaN(handoff)) return null;
    const now = at.getTime();
    if (now < handoff) return null;
    const days = Math.floor((now - handoff) / DAY_MS);
    return layer.memberIds[days % layer.memberIds.length] ?? null;
  }
}

/**
 * FollowTheSunStrategy picks the member whose local working hours (09:00–17:00
 * in their own timezone) contain the given instant. If multiple members match,
 * the first in `memberIds` wins. If none match, returns null so the resolver
 * can fall through to the next layer.
 *
 * NOTE: This strategy needs each member's timezone. To keep the strategy pure
 * and decoupled from the database, we read the tz from the layer's `tz` field
 * for a single-member layer, and from a provided map for multi-member layers.
 * For Day 5 we support the common case: one member per layer (one tz each).
 * The resolver passes the full user tz map; see `resolve.ts`.
 */
export class FollowTheSunStrategy implements RotationStrategy {
  readonly kind = "followTheSun";

  resolve(layer: RotationLayer, at: Date): UserId | null {
    if (layer.memberIds.length === 0) return null;
    const handoff = new Date(layer.handoffIso).getTime();
    if (Number.isNaN(handoff) || at.getTime() < handoff) return null;

    // Single-member layer: that member is "on" during their local 09:00–17:00.
    // Multi-member: we pick the first member whose tz is in working hours.
    // tz list is attached by the resolver via layer.tz (single) or a tzByUser map
    // passed through a closure — see FollowTheSunStrategyFactory in resolve.ts.
    return null; // base class never resolves; use the factory below
  }
}

/**
 * Factory that builds a FollowTheSunStrategy with access to a userId → tz map.
 * Keeping the tz map in a closure lets the core resolver stay pure (it takes
 * the map as an argument) while the strategy remains a normal object.
 */
export function makeFollowTheSunStrategy(
  tzByUser: Record<UserId, string>,
): RotationStrategy {
  return {
    kind: "followTheSun",
    resolve(layer: RotationLayer, at: Date): UserId | null {
      if (layer.memberIds.length === 0) return null;
      const handoff = new Date(layer.handoffIso).getTime();
      if (Number.isNaN(handoff) || at.getTime() < handoff) return null;

      for (const userId of layer.memberIds) {
        const tz = tzByUser[userId] ?? layer.tz;
        if (isWorkingHours(at, tz)) return userId;
      }
      return null;
    },
  };
}

/**
 * Returns true if `at` falls between 09:00 (inclusive) and 17:00 (exclusive)
 * in the given IANA timezone. Uses Intl.DateTimeFormat so it is DST-correct.
 */
export function isWorkingHours(at: Date, tz: string): boolean {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(at);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  if (Number.isNaN(hour) || Number.isNaN(minute)) return false;
  const minutes = hour * 60 + minute;
  return minutes >= 9 * 60 && minutes < 17 * 60;
}
