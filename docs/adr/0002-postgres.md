# ADR-0002: PostgreSQL as the primary data store

## Status

Accepted

## Context

Sundial stores schedules, rotation layers, overrides, escalation policies, and
an append-only audit log. Key requirements:

- Correct handling of timestamps with timezone (`TIMESTAMPTZ`).
- Transactional integrity for swaps and policy changes.
- JSONB for audit before/after snapshots.
- Easy managed hosting on free tiers (Render, Railway, Neon, Supabase).

## Decision

Use **PostgreSQL** as the primary store, accessed via Prisma ORM from the API
and worker.

## Consequences

- `TIMESTAMPTZ` guarantees correct storage of instants across timezones.
- JSONB gives us flexible audit payloads without extra tables.
- Prisma provides type-safe access and migrations, keeping the API typed end-to-end.
- Slight vendor lock via Prisma migrations, but SQL is standard and portable.

## Alternatives considered

- **SQLite**: rejected — poor concurrent-write behavior for a worker + API.
- **MongoDB**: rejected — we want relational integrity (FKs, cascades) and
  strong timestamp semantics.
- **DynamoDB**: rejected — overkill; harder local dev and DST-safe querying.
