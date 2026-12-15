import { prisma } from "../db";
import type {
  Schedule as PrismaSchedule,
  RotationLayer as PrismaLayer,
  Override as PrismaOverride,
} from "@prisma/client";
import type {
  Schedule,
  RotationLayer,
  Override,
  StrategyKind,
} from "@sundial/shared";

type ScheduleWithLayers = PrismaSchedule & {
  layers: (PrismaLayer & { members: { userId: string; position: number }[] })[];
};

/** Maps a Prisma schedule row into the pure domain Schedule type. */
export function toDomainSchedule(row: ScheduleWithLayers): Schedule {
  const layers: RotationLayer[] = [...row.layers]
    .sort((a, b) => a.position - b.position)
    .map((l) => ({
      id: l.id,
      strategy: l.strategy as StrategyKind,
      memberIds: [...l.members]
        .sort((a, b) => a.position - b.position)
        .map((m) => m.userId),
      handoffIso: l.handoffAt.toISOString(),
      tz: l.tz,
    }));

  return {
    id: row.id,
    name: row.name,
    layers,
  };
}

/** Maps Prisma overrides to domain overrides. */
export function toDomainOverrides(rows: PrismaOverride[]): Override[] {
  return rows.map((o) => ({
    id: o.id,
    scheduleId: o.scheduleId,
    userId: o.userId,
    startsAtIso: o.startsAt.toISOString(),
    endsAtIso: o.endsAt.toISOString(),
  }));
}

/** Loads a schedule with its layers and members by id. */
export async function getScheduleById(id: string) {
  return prisma.schedule.findUnique({
    where: { id },
    include: {
      layers: {
        orderBy: { position: "asc" },
        include: {
          members: { orderBy: { position: "asc" } },
        },
      },
    },
  });
}

/** Returns all schedules (with layers) for the list endpoint. */
export async function listSchedules() {
  return prisma.schedule.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      layers: {
        orderBy: { position: "asc" },
        include: { members: { orderBy: { position: "asc" } } },
      },
    },
  });
}

/** Returns overrides for a schedule. */
export async function getOverridesForSchedule(scheduleId: string) {
  return prisma.override.findMany({ where: { scheduleId } });
}

/** Loads the tz map for a set of user ids. */
export async function getTzMap(
  userIds: string[],
): Promise<Record<string, string>> {
  if (userIds.length === 0) return {};
  const users = await prisma.user.findMany({ where: { id: { in: userIds } } });
  const map: Record<string, string> = {};
  for (const u of users) map[u.id] = u.tz;
  return map;
}
