import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { buildApp } from "../src/server";
import { prisma } from "../src/db";
import type { FastifyInstance } from "fastify";

describe("Overrides API", () => {
  let app: FastifyInstance;
  let scheduleId: string;
  const userId = `override-user-${Date.now()}`;

  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    app = await buildApp();

    await prisma.user.create({
      data: {
        id: userId,
        name: "Override User",
        email: `${userId}@example.com`,
        tz: "UTC",
      },
    });

    const res = await app.inject({
      method: "POST",
      url: "/schedules",
      payload: {
        name: "Override Schedule",
        layers: [
          {
            strategy: "weekly",
            memberIds: [userId],
            handoffIso: "2024-01-01T00:00:00.000Z",
            tz: "UTC",
          },
        ],
      },
    });
    scheduleId = JSON.parse(res.body).id;
  });

  afterAll(async () => {
    if (scheduleId)
      await prisma.schedule.deleteMany({ where: { id: scheduleId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    if (app) await app.close();
  });

  it("POST /overrides creates an override", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/overrides",
      payload: {
        scheduleId,
        userId,
        startsAtIso: "2024-02-01T00:00:00.000Z",
        endsAtIso: "2024-02-02T00:00:00.000Z",
      },
    });
    expect(res.statusCode).toBe(201);
    expect(res.headers["content-type"]).toContain("application/json");
    const body = JSON.parse(res.body);
    expect(body.userId).toBe(userId);
  });

  it("POST /overrides rejects overlapping override with 409 problem+json", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/overrides",
      payload: {
        scheduleId,
        userId,
        startsAtIso: "2024-02-01T12:00:00.000Z", // overlaps previous
        endsAtIso: "2024-02-03T00:00:00.000Z",
      },
    });
    expect(res.statusCode).toBe(409);
    expect(res.headers["content-type"]).toContain("application/problem+json");
    const body = JSON.parse(res.body);
    expect(body.status).toBe(409);
    expect(body.title).toBe("Conflict");
  });

  it("POST /overrides rejects endsAt <= startsAt with 400", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/overrides",
      payload: {
        scheduleId,
        userId,
        startsAtIso: "2024-02-05T00:00:00.000Z",
        endsAtIso: "2024-02-04T00:00:00.000Z",
      },
    });
    expect(res.statusCode).toBe(400);
  });

  it("POST /overrides rejects unknown schedule with 404", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/overrides",
      payload: {
        scheduleId: "nonexistent",
        userId,
        startsAtIso: "2024-02-01T00:00:00.000Z",
        endsAtIso: "2024-02-02T00:00:00.000Z",
      },
    });
    expect(res.statusCode).toBe(404);
  });

  it("GET /schedules/:id/overrides lists created overrides", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/schedules/${scheduleId}/overrides`,
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.length).toBeGreaterThanOrEqual(1);
    expect(body[0].userId).toBe(userId);
  });
});
