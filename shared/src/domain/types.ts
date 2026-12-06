// Core domain types for Sundial.
// All instants are stored as UTC ISO-8601 strings (e.g. "2024-03-10T09:00:00.000Z").
// Timezones are IANA identifiers (e.g. "America/New_York").

export type UserId = string;
export type ScheduleId = string;
export type LayerId = string;
export type OverrideId = string;
export type PolicyId = string;

/** A person who can be on-call. */
export interface User {
  id: UserId;
  name: string;
  email: string;
  /** IANA timezone, e.g. "Europe/London". */
  tz: string;
}

/** Rotation strategy kinds supported by the engine. */
export type StrategyKind = "weekly" | "daily" | "followTheSun";

/**
 * One layer of a schedule. Layers are evaluated in order; the first layer
 * that resolves a user for the given instant wins (layer precedence).
 */
export interface RotationLayer {
  id: LayerId;
  strategy: StrategyKind;
  /** Ordered list of members. Rotation advances through this list. */
  memberIds: UserId[];
  /** The instant of the first handoff, in UTC ISO. */
  handoffIso: string;
  /** IANA timezone in which the rotation is interpreted. */
  tz: string;
}

/** A schedule is an ordered stack of rotation layers. */
export interface Schedule {
  id: ScheduleId;
  name: string;
  /** Ordered by precedence (index 0 = highest precedence). */
  layers: RotationLayer[];
}

/** A time-bounded override that supersedes the rotation for one user. */
export interface Override {
  id: OverrideId;
  scheduleId: ScheduleId;
  userId: UserId;
  startsAtIso: string;
  endsAtIso: string;
}

/** A single point in time, stored as UTC ISO-8601. */
export interface Instant {
  iso: string;
}

/** Escalation states. */
export type EscalationState =
  | "triggered"
  | "notified"
  | "escalated"
  | "acknowledged"
  | "resolved";

/** One step in an escalation policy. */
export interface PolicyStep {
  afterMinutes: number;
  targetUserId: UserId;
}

/** An escalation policy is an ordered list of steps. */
export interface EscalationPolicy {
  id: PolicyId;
  name: string;
  steps: PolicyStep[];
}

/** Append-only audit event. */
export interface AuditEvent {
  id: string;
  actorId: UserId;
  action: string;
  entity: string;
  entityId: string;
  before: unknown;
  after: unknown;
  atIso: string;
}
