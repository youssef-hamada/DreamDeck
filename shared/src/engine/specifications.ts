import type { Override } from "../domain/types";

/**
 * Specification pattern.
 * A Specification encapsulates a business rule as a composable predicate.
 * Here we use it to keep override precedence logic isolated, testable, and
 * reusable across the engine and the API (e.g., for validation).
 */

export interface Specification<T> {
  isSatisfiedBy(candidate: T): boolean;
}

/**
 * Returns true if the given instant falls within the override's active window.
 * The window is [startsAt, endsAt), i.e., start is inclusive, end is exclusive.
 */
export class OverrideIsActive implements Specification<Override> {
  constructor(private readonly instantIso: string) {}

  isSatisfiedBy(override: Override): boolean {
    const t = new Date(this.instantIso).getTime();
    const s = new Date(override.startsAtIso).getTime();
    const e = new Date(override.endsAtIso).getTime();

    if (Number.isNaN(t) || Number.isNaN(s) || Number.isNaN(e)) return false;
    return t >= s && t < e;
  }
}

/**
 * Returns true if the override belongs to the specified schedule.
 */
export class OverrideBelongsToSchedule implements Specification<Override> {
  constructor(private readonly scheduleId: string) {}

  isSatisfiedBy(override: Override): boolean {
    return override.scheduleId === this.scheduleId;
  }
}

/** Combines two specifications with logical AND. */
export class AndSpecification<T> implements Specification<T> {
  constructor(
    private readonly left: Specification<T>,
    private readonly right: Specification<T>,
  ) {}

  isSatisfiedBy(candidate: T): boolean {
    return (
      this.left.isSatisfiedBy(candidate) && this.right.isSatisfiedBy(candidate)
    );
  }
}

/** Combines two specifications with logical OR. */
export class OrSpecification<T> implements Specification<T> {
  constructor(
    private readonly left: Specification<T>,
    private readonly right: Specification<T>,
  ) {}

  isSatisfiedBy(candidate: T): boolean {
    return (
      this.left.isSatisfiedBy(candidate) || this.right.isSatisfiedBy(candidate)
    );
  }
}
