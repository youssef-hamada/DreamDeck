import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

export default async function globalSetup() {
  // Ensure Prisma schema is applied to the configured DATABASE_URL
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: process.env,
  });

  // Optional safety cleanup of test-prefixed rows
  const prisma = new PrismaClient();
  try {
    await prisma.auditEvent.deleteMany({
      where: { actorId: { startsWith: "test-" } },
    });
    await prisma.override.deleteMany({
      where: { userId: { startsWith: "test-" } },
    });
    await prisma.override.deleteMany({
      where: { userId: { startsWith: "override-user-" } },
    });
    await prisma.schedule.deleteMany({
      where: { name: { startsWith: "Test" } },
    });
    await prisma.schedule.deleteMany({
      where: { name: { startsWith: "Override" } },
    });
    await prisma.user.deleteMany({
      where: { id: { startsWith: "test-" } },
    });
    await prisma.user.deleteMany({
      where: { id: { startsWith: "override-user-" } },
    });
  } finally {
    await prisma.$disconnect();
  }
}
