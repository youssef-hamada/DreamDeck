# ADR-0001: Pure Rotation Engine (Core/Shell Separation)

## Status

Accepted

## Context

On-call resolution depends on timezones, DST, overrides, and layer precedence.
These rules are easy to get wrong and hard to test if tangled with I/O
(database reads, HTTP requests, notifications). We need a design where the
core logic is exhaustively testable without a database or network.

## Decision

All rotation resolution logic lives in `shared/src/engine/` as **pure
functions**: given a `Schedule`, an optional list of `Override`s, and an
`Instant`, they return a `UserId`. No database, no clock, no I/O. The API and
worker act as the "imperative shell" that loads data, calls the pure engine,
and performs side effects (persistence, notifications).

This is the **Pure Core / Imperative Shell** pattern (a.k.a. functional core,
imperative shell).

## Consequences

- Unit and property-based tests run in milliseconds with no fixtures or DB.
- DST and precedence bugs are caught by tests, not production.
- The engine is portable (could be reused in a CLI, worker, or client).
- Slight extra plumbing: the shell must map DB rows to domain types.

## Alternatives considered

- **Logic in service classes with DB access**: rejected — untestable without DB, slow tests.
- **Logic in SQL**: rejected — DST correctness in SQL is painful and opaque.
