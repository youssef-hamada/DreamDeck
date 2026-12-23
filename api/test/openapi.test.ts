import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { buildApp } from "../src/server";
import type { FastifyInstance } from "fastify";

describe("OpenAPI /docs", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it("GET /docs/json returns valid OpenAPI 3.0 JSON with all paths", async () => {
    const res = await app.inject({ method: "GET", url: "/docs/json" });
    expect(res.statusCode).toBe(200);
    const spec = JSON.parse(res.body);

    expect(spec.openapi).toMatch(/^3\.0/);
    expect(spec.info.title).toBe("Sundial API");
    expect(spec.paths).toHaveProperty("/health");
    expect(spec.paths).toHaveProperty("/schedules");
    expect(spec.paths).toHaveProperty("/schedules/{id}/oncall");
    expect(spec.paths).toHaveProperty("/schedules/{id}/overrides");
    expect(spec.paths).toHaveProperty("/overrides");
    expect(spec.components.schemas).toHaveProperty("Problem");
  });

  it("GET /docs returns Swagger UI HTML", async () => {
    const res = await app.inject({ method: "GET", url: "/docs" });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/html");
    expect(res.body).toContain("swagger");
  });
});
