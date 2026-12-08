/**
 * Timezone and DST helpers.
 *
 * DST AMBIGUITY POLICY:
 * - Spring forward (gap): A local time that "does not exist" (e.g. 02:30 on
 *   2024-03-10 in America/New_York) is resolved as if the clock jumped from
 *   01:59:59 directly to 03:00:00. We use Intl.DateTimeFormat to determine the
 *   actual offset at the target instant, which handles this natively.
 * - Fall back (overlap): A local time that "happens twice" (e.g. 01:30 on
 *   2024-11-03 in America/New_York) resolves to the FIRST occurrence (EDT).
 *   We implement this by always calculating offsets from the UTC instant and
 *   never re-interpreting local strings back into dates.
 *
 * Because all instants in the domain are stored as UTC ISO strings and we only
 * use Intl to FORMAT them, both policies fall out for free without manual
 * offset arithmetic. The tests in `__tests__/dst.test.ts` prove it.
 */

/** Returns the UTC offset (in minutes) for a given instant in a given IANA tz. */
export function getUtcOffsetMinutes(at: Date, tz: string): number {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(at);
  const get = (t: string) =>
    Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour") === 24 ? 0 : get("hour"),
    get("minute"),
    get("second"),
  );
  return Math.round((asUtc - at.getTime()) / 60000);
}

/** Formats an instant as an ISO-like string in the given IANA tz (for logs/tests). */
export function toZonedIso(at: Date, tz: string): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  return fmt.format(at).replace(", ", "T");
}

/** Returns the instant "now" in a given IANA tz (still a UTC Date underneath). */
export function zonedNow(
  tz: string,
  clock: () => Date = () => new Date(),
): Date {
  // Intl doesn't let us create a Date "in" a tz directly, but since we store
  // UTC and only display in tz, "now" is the same instant regardless of tz.
  // This helper exists for symmetry and to allow an injected clock in tests.
  void tz;
  return clock();
}

/**
 * Adds `weeks` to an instant. Calendar-safe: if the source instant falls on a
 * DST boundary, the result is still exactly N*7*24h later in UTC (which is what
 * "one week" means for rotation windows). We deliberately DO NOT try to
 * preserve local wall-clock time across DST because rotation windows are
 * defined in UTC duration.
 */
export function addWeeksZoned(at: Date, weeks: number): Date {
  return new Date(at.getTime() + weeks * 7 * 24 * 60 * 60 * 1000);
}

/** Returns true if the two instants are in different DST phases in the tz. */
export function isDstTransitionBetween(a: Date, b: Date, tz: string): boolean {
  return getUtcOffsetMinutes(a, tz) !== getUtcOffsetMinutes(b, tz);
}
