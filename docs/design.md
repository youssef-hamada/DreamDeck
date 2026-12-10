# Sundial — Design Document

## 1. Problem & Scope

On-call scheduling is deceptively hard: rotations must resolve correctly across
IANA timezones and DST transitions, overrides must take precedence, and
escalation policies must fire reliably. Sundial lets teams define rotations,
overrides, and escalation policies, and answers the question "who is on-call at
instant T?" correctly, then pages them.

Scope (in): rotation strategies (weekly/daily/follow-the-sun), overrides and
swaps, escalation policies with timeouts, notifications (email/webhook),
iCal export, audit log.

Out of scope: mobile apps, billing, SSO.

## 2. Architecture

_(diagram added Day 4)_
Pure core / imperative shell (see ADR-0001):

- `shared/` — pure domain + rotation engine (no I/O)
- `api/` — Fastify REST API + Prisma/Postgres (imperative shell)
- `api/src/worker/` — background worker for reminders and escalation timers
- `web/` — React SPA

## 3. Patterns Used & Justification

_(filled in Day 27)_

## 4. Key Decisions

- ADR-0001: Pure rotation engine
  _(more added as we go)_

## 5. Data Model

## 5. Data Model

Core entities: `User`, `Schedule`, `RotationLayer` (+ ordered members),
`Override`, `EscalationPolicy` (+ ordered steps), `Incident`, `AuditEvent`.
All timestamps are `TIMESTAMPTZ` and stored as UTC instants. Layer/member/step
ordering is persisted via an explicit `position` column to keep precedence
deterministic. Audit events are append-only (no update/delete exposed via the
API). See `api/prisma/schema.prisma` for the authoritative schema and
`docs/adr/0002-postgres.md` for the store decision.

## 6. The Hard Part: Time

Timezone and DST correctness is the core technical challenge of Sundial.

**Storage:** All instants are stored as UTC ISO-8601 strings (`TIMESTAMPTZ` in Postgres).

**Resolution:** The engine uses `Intl.DateTimeFormat` to calculate UTC offsets
for a given IANA timezone at a specific instant. This is the only reliable way
in JavaScript to get DST-aware behavior without a heavy library.

**DST Ambiguity Policy:**

- **Spring Forward (Gap):** A local time that "does not exist" resolves by jumping forward. We avoid generating non-existent local times because we calculate rotation windows based on UTC duration, not local wall-clock arithmetic.
- **Fall Back (Overlap):** A local time that happens twice resolves to the **first** occurrence (e.g., EDT before EST). Because we format from UTC, this is handled natively by the JS engine.

**Why UTC Duration?**
A "weekly" rotation means exactly 7 \* 24 hours in UTC, not necessarily the same
local time next week. We chose this because it keeps the engine pure and
predictable. If a team in New York wants a handoff at 09:00 local time every
Monday, they should use the `followTheSun` strategy (or an external cron that
creates overrides).

**Testing:**
The test suite includes specific fixtures for:

- US Spring Forward (2024-03-10)
- US Fall Back (2024-11-03)
- Europe/London changeovers
  We assert that the on-call user does not change _because_ of a DST transition.

## 7. Testing Strategy

_(added Day 27)_

## 8. CI/CD

_(added Day 26)_

## 9. Deployment & Cost

_(added Day 27)_

## 10. Above-and-Beyond

iCal export, append-only audit log, property-based invariants.
