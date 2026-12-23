import "dotenv/config"; // loads api/.env if present

process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:5432/sundial_test";
process.env.NOTIFIER = "mock";
