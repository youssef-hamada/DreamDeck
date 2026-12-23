import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { buildApp } from "../src/server";
import { prisma } from "../src/db";
import type { FastifyInstance } from "fastify";

describe("API integration lifecycle", () => {
  let app: FastifyInstance;
  const u1 = `test-u1-${Date.now()}`;
  const u2 = `test-u2-${Date.now()}`;
  const scheduleName = `Test Integration ${Date.now()}`;
  let scheduleId: string;

  beforeAll(async () => {
    app = await buildApp();
    await prisma.user.createMany({
      data: [
        { id: u1, name: "Alice", email: `${u1}@example.com`, tz: "UTC" },
        { id: u2, name: "Bob", email: `${u2}@example.com`, tz: "UTC" },
      ],
    });
  });

  afterAll(async () => {
    if (scheduleId) {
      await prisma.schedule.deleteMany({ where: { id: scheduleId } });
    }
    await prisma.user.deleteMany({ where: { id: { in: [u1, u2] } } });
    if (app) await app.close();
  });

  it("health endpoint responds", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).ok).toBe(true);
  });

  it("creates a schedule, resolves on-call, applies an override, and reflects it", async () => {
    // 1. Create schedule: weekly rotation alice/bob starting 2024-01-01
    const createRes = await app.inject({
      method: "POST",
      url: "/schedules",
      payload: {
        name: scheduleName,
        layers: [
          {
            strategy: "weekly",
            memberIds: [u1, u2],
            handoffIso: "2024-01-01T00:00:00.000Z",
            tz: "UTC",
          },
        ],
      },
    });
    expect(createRes.statusCode).toBe(201);
    scheduleId = JSON.parse(createRes.body).id;

    // 2. Resolve on-call on day 1 -> alice
    const oncall1 = await app.inject({
      method: "GET",
      url: `/schedules/${scheduleId}/oncall?at=2024-01-01T12:00:00.000Z`,
    });
    expect(oncall1.statusCode).toBe(200);
    expect(JSON.parse(oncall1.body).userId).toBe(u1);

    // 3. Resolve on-call one week later -> bob
    const oncall2 = await app.inject({
      method: "GET",
      url: `/schedules/${scheduleId}/oncall?at=2024-01-08T12:00:00.000Z`,
    });
    expect(oncall2.statusCode).toBe(200);
    expect(JSON.parse(oncall2.body).userId).toBe(u2);

    // 4. Create override: alice covers 2024-01-08
    const ovrRes = await app.inject({
      method: "POST",
      url: "/overrides",
      payload: {
        scheduleId,
        userId: u1,
        startsAtIso: "2024-01-08T00:00:00.000Z",
        endsAtIso: "2024-01-09T00:00:00.000Z",
      },
    });
    expect(ovrRes.statusCode).toBe(201);

    // 5. Resolve again -> override wins -> alice
    const oncall3 = await app.inject({
      method: "GET",
      url: `/schedules/${scheduleId}/oncall?at=2024-01-08T12:00:00.000Z`,
    });
    expect(oncall3.statusCode).toBe(200);
    expect(JSON.parse(oncall3.body).userId).toBe(u1);

    // 6. Overlap rejected
    const overlapRes = await app.inject({
      method: "POST",
      url: "/overrides",
      payload: {
        scheduleId,
        userId: u1,
        startsAtIso: "2024-01-08T12:00:00.000Z",
        endsAtIso: "2024-01-10T00:00:00.000Z",
      },
    });
    expect(overlapRes.statusCode).toBe(409);
    expect(overlapRes.headers["content-type"]).toContain(
      "application/problem+json",
    );
  });
});
