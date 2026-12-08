# Testing Strategy

Sundial uses the test pyramid: fast pure unit tests at the base, integration
tests against Postgres in the middle, and Playwright E2E at the top.

## Current inventory (updated each day)

| Layer                       | Count  | Notes                                         |
| --------------------------- | ------ | --------------------------------------------- |
| Unit — domain fixtures      | 1      | `shared/domain/__tests__/types.test.ts`       |
| Unit — WeeklyStrategy       | 13     | boundary, wrap, single-member, empty, invalid |
| Unit — DailyStrategy        | 6      | boundary, wrap                                |
| Unit — FollowTheSun         | 6      | working hours, DST-aware, multi-tz            |
| Unit — whoIsOnCall resolver | 8      | precedence, overrides, invalid input          |
| Unit — DST + time helpers   | 10     | US spring/fall, London, addWeeks, toZonedIso  |
| **Unit total**              | **44** |                                               |
| Integration — API           | 0      | added Day 9+                                  |
| Integration — Worker        | 0      | added Day 19                                  |
| E2E — Playwright            | 0      | added Day 25                                  |

## Why each layer exists

- **Unit tests** verify pure logic (rotation, DST, precedence, state machine)
  with zero I/O. They run in <2s and catch the majority of correctness bugs.
- **Integration tests** verify the API and worker against a real Postgres, so
  Prisma queries, migrations, and transactional behavior are exercised.
- **E2E tests** verify the deployed app end-to-end from a browser, exercising
  frontend + API + DB together.

## DST fixtures used

| Fixture           | Instant (UTC)     | TZ               | Why                |
| ----------------- | ----------------- | ---------------- | ------------------ |
| US spring forward | 2024-03-10T07:00Z | America/New_York | offset -300 → -240 |
| US fall back      | 2024-11-03T06:00Z | America/New_York | offset -240 → -300 |
| London spring     | 2024-03-31T01:00Z | Europe/London    | offset 0 → 60      |
| London fall       | 2024-10-27T01:00Z | Europe/London    | offset 60 → 0      |
