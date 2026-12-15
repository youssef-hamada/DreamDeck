import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db";
import {
  getScheduleById,
  listSchedules,
  toDomainSchedule,
  toDomainOverrides,
  getOverridesForSchedule,
  getTzMap,
} from "../services/scheduleService";
import { whoIsOnCallWithOverrides } from "@sundial/shared";

const createScheduleSchema = z.object({
  name: z.string().min(1),
  layers: z
    .array(
      z.object({
        strategy: z.enum(["weekly", "daily", "followTheSun"]),
        memberIds: z.array(z.string()).min(1),
        handoffIso: z.string().datetime(),
        tz: z.string().min(1),
      }),
    )
    .min(1),
});

const oncallQuerySchema = z.object({
  at: z.string().datetime(),
});

export async function scheduleRoutes(app: FastifyInstance) {
  // List all schedules
  app.get("/schedules", async () => {
    const rows = await listSchedules();
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      layers: r.layers.length,
    }));
  });

  // Create a schedule
  app.post("/schedules", async (request, reply) => {
    const parsed = createScheduleSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        type: "about:blank",
        title: "Bad Request",
        status: 400,
        detail: parsed.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
      });
    }

    const { name, layers } = parsed.data;

    const created = await prisma.schedule.create({
      data: {
        name,
        layers: {
          create: layers.map((l, idx) => ({
            strategy: l.strategy,
            handoffAt: new Date(l.handoffIso),
            tz: l.tz,
            position: idx,
            members: {
              create: l.memberIds.map((userId, mIdx) => ({
                userId,
                position: mIdx,
              })),
            },
          })),
        },
      },
      include: {
        layers: {
          orderBy: { position: "asc" },
          include: { members: { orderBy: { position: "asc" } } },
        },
      },
    });

    const domain = toDomainSchedule(created);
    return reply.status(201).send(domain);
  });

  // Get on-call user at a specific instant
  app.get("/schedules/:id/oncall", async (request, reply) => {
    const params = z.object({ id: z.string() }).safeParse(request.params);
    const query = oncallQuerySchema.safeParse(request.query);
    if (!params.success || !query.success) {
      return reply.status(400).send({
        type: "about:blank",
        title: "Bad Request",
        status: 400,
        detail: "Invalid id or 'at' query parameter (must be ISO datetime)",
      });
    }

    const row = await getScheduleById(params.data.id);
    if (!row) {
      return reply.status(404).send({
        type: "about:blank",
        title: "Not Found",
        status: 404,
        detail: `Schedule ${params.data.id} not found`,
      });
    }

    const domainSchedule = toDomainSchedule(row);
    const overrideRows = await getOverridesForSchedule(row.id);
    const domainOverrides = toDomainOverrides(overrideRows);

    // Build tz map for followTheSun if needed
    const allMemberIds = domainSchedule.layers.flatMap((l) => l.memberIds);
    const tzByUser = await getTzMap(allMemberIds);

    try {
      const userId = whoIsOnCallWithOverrides(
        domainSchedule,
        domainOverrides,
        { iso: query.data.at },
        { tzByUser },
      );
      return { userId, resolvedAt: query.data.at };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return reply.status(422).send({
        type: "about:blank",
        title: "Unprocessable Entity",
        status: 422,
        detail: message,
      });
    }
  });
}
