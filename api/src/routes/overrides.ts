import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db";
import { sendProblem } from "../validation/problem";

const createOverrideSchema = z.object({
  scheduleId: z.string().min(1),
  userId: z.string().min(1),
  startsAtIso: z.string().datetime(),
  endsAtIso: z.string().datetime(),
});

export async function overrideRoutes(app: FastifyInstance) {
  // List overrides for a schedule
  app.get("/schedules/:id/overrides", async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    if (!params.success) {
      return sendProblem(
        reply,
        400,
        "Bad Request",
        "Invalid schedule id",
        "about:blank",
        request.url,
      );
    }

    const schedule = await prisma.schedule.findUnique({
      where: { id: params.data.id },
    });
    if (!schedule) {
      return sendProblem(
        reply,
        404,
        "Not Found",
        `Schedule ${params.data.id} not found`,
        "about:blank",
        request.url,
      );
    }

    const rows = await prisma.override.findMany({
      where: { scheduleId: params.data.id },
      orderBy: { startsAt: "asc" },
    });

    return rows.map((o) => ({
      id: o.id,
      scheduleId: o.scheduleId,
      userId: o.userId,
      startsAtIso: o.startsAt.toISOString(),
      endsAtIso: o.endsAt.toISOString(),
    }));
  });

  // Create an override with overlap validation
  app.post("/overrides", async (request, reply) => {
    const parsed = createOverrideSchema.safeParse(request.body);
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ");
      return sendProblem(
        reply,
        400,
        "Bad Request",
        detail,
        "about:blank",
        request.url,
      );
    }

    const { scheduleId, userId, startsAtIso, endsAtIso } = parsed.data;
    const startsAt = new Date(startsAtIso);
    const endsAt = new Date(endsAtIso);

    if (endsAt.getTime() <= startsAt.getTime()) {
      return sendProblem(
        reply,
        400,
        "Bad Request",
        "endsAtIso must be strictly after startsAtIso",
        "about:blank",
        request.url,
      );
    }

    const [schedule, user] = await Promise.all([
      prisma.schedule.findUnique({ where: { id: scheduleId } }),
      prisma.user.findUnique({ where: { id: userId } }),
    ]);

    if (!schedule) {
      return sendProblem(
        reply,
        404,
        "Not Found",
        `Schedule ${scheduleId} not found`,
        "about:blank",
        request.url,
      );
    }
    if (!user) {
      return sendProblem(
        reply,
        404,
        "Not Found",
        `User ${userId} not found`,
        "about:blank",
        request.url,
      );
    }

    // Overlap check: existing override for the SAME USER overlapping [startsAt, endsAt)
    // Rule: startsA < endsB && startsB < endsA (half-open intervals)
    const overlapping = await prisma.override.findFirst({
      where: {
        userId,
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
    });

    if (overlapping) {
      return sendProblem(
        reply,
        409,
        "Conflict",
        `User ${userId} already has an override overlapping this window (${overlapping.id})`,
        "about:blank",
        request.url,
      );
    }

    const created = await prisma.override.create({
      data: { scheduleId, userId, startsAt, endsAt },
    });

    return reply.status(201).send({
      id: created.id,
      scheduleId: created.scheduleId,
      userId: created.userId,
      startsAtIso: created.startsAt.toISOString(),
      endsAtIso: created.endsAt.toISOString(),
    });
  });
}
