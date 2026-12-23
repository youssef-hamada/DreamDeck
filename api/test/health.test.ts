import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { buildApp } from "../src/server";
import type { FastifyInstance } from "fastify";

describe("GET /health", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    // Set test env so config doesn't fail
    process.env.DATABASE_URL =
      "postgresql://postgres:postgres@localhost:5432/sundial_test";
    process.env.NODE_ENV = "test";
    app = await buildApp();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it("returns 200 and ok status", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body).toMatchObject({
      ok: true,
      version: "0.1.0",
    });
    expect(body.timestamp).toBeDefined();
  });
});
