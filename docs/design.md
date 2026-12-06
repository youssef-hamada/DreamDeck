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

_(added Day 6)_

## 7. Testing Strategy

_(added Day 27)_

## 8. CI/CD

_(added Day 26)_

## 9. Deployment & Cost

_(added Day 27)_

## 10. Above-and-Beyond

iCal export, append-only audit log, property-based invariants.
