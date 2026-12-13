import Fastify from "fastify";
import cors from "@fastify/cors";
import { getConfig } from "./config";
import { healthRoutes } from "./routes/health";

export async function buildApp() {
  const app = Fastify({
    logger: process.env.NODE_ENV === "test" ? false : true,
  });

  await app.register(cors, { origin: true });

  // Register routes
  await app.register(healthRoutes);

  return app;
}

// Only start the server if this file is run directly (not when imported by tests)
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
