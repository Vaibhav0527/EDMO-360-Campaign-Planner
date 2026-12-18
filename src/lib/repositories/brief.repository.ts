import { editHistory, withEditOrigins } from "@/lib/asset-origin";
import { EventBrief, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function listEventBriefs(): Promise<
  Array<
    EventBrief & {
      _count: {
        recommendations: number;
        assets: number;
      };
    }
  >
> {
  return prisma.eventBrief.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      _count: {
        select: {
          recommendations: true,
          assets: { where: { currentVersionId: { not: null } } },
        },
      },
    },
  });
}

export async function findEventBriefById(
  id: string,
  tx: Prisma.TransactionClient = prisma,
  includeRetired = false,
) {
  const brief = await tx.eventBrief.findUnique({
    where: { id },
    include: {
      auditLogs: editHistory,
      recommendations: {
        orderBy: { channel: "asc" },
      },
      plan: {
        include: {
          selections: true,
        },
      },
      assets: {
        where: includeRetired ? undefined : { currentVersionId: { not: null } },
        include: {
          currentVersion: true,
          versions: {
            orderBy: { versionNumber: "desc" },
          },
        },
      },
      launchRecord: true,
    },
  });
  return brief && withEditOrigins(brief);
}
