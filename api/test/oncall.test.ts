import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { buildApp } from "../src/server";
import { prisma } from "../src/db";
import type { FastifyInstance } from "fastify";

describe("Schedules API", () => {
  let app: FastifyInstance;
  let scheduleId: string;
  const userId = `test-user-${Date.now()}`;

  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    app = await buildApp();

    // Create a user directly via Prisma so schedule members are valid
    await prisma.user.create({
      data: {
        id: userId,
        name: "Test User",
        email: `${userId}@example.com`,
        tz: "UTC",
      },
    });
  });

  afterAll(async () => {
    // Clean up in reverse dependency order
    if (scheduleId) {
      await prisma.schedule.deleteMany({ where: { id: scheduleId } });
    }
    await prisma.user.deleteMany({ where: { id: userId } });
    await app.close();
  });

  it("POST /schedules creates a schedule", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/schedules",
      payload: {
        name: "Test Primary",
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

    expect(res.statusCode).toBe(201);
    const body = JSON.parse(res.body);
    expect(body.name).toBe("Test Primary");
    expect(body.layers).toHaveLength(1);
    expect(body.layers[0].memberIds).toEqual([userId]);
    scheduleId = body.id;
  });

  it("GET /schedules lists the created schedule", async () => {
    const res = await app.inject({ method: "GET", url: "/schedules" });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.some((s: any) => s.id === scheduleId)).toBe(true);
  });

  it("GET /schedules/:id/oncall returns the pure engine result", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/schedules/${scheduleId}/oncall?at=2024-01-01T12:00:00.000Z`,
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.userId).toBe(userId);
    expect(body.resolvedAt).toBe("2024-01-01T12:00:00.000Z");
  });

  it("GET /schedules/:id/oncall returns 400 for invalid 'at'", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/schedules/${scheduleId}/oncall?at=not-a-date`,
    });
    expect(res.statusCode).toBe(400);
  });

  it("GET /schedules/:id/oncall returns 404 for missing schedule", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/schedules/does-not-exist/oncall?at=2024-01-01T12:00:00.000Z`,
    });
    expect(res.statusCode).toBe(404);
  });
});
