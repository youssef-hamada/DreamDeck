import Fastify from "fastify";
import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { getConfig } from "./config";
import { healthRoutes } from "./routes/health";
import { scheduleRoutes } from "./routes/schedules";
import { overrideRoutes } from "./routes/overrides";
import { openApiSpec } from "./openapi";

export async function buildApp() {
  const app = Fastify({
    logger: process.env.NODE_ENV === "test" ? false : true,
  });

  await app.register(cors, { origin: true });

  // OpenAPI + Swagger UI
  await app.register(swagger, {
    openapi: openApiSpec as any,
  });
  await app.register(swaggerUi, {
    routePrefix: "/docs",
    uiConfig: {
      docExpansion: "list",
      deepLinking: false,
    },
  });

  await app.register(healthRoutes);
  await app.register(scheduleRoutes);
  await app.register(overrideRoutes);

  return app;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const config = getConfig();
  const app = await buildApp();
  try {
    await app.listen({ port: config.PORT, host: "0.0.0.0" });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}
