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
          assets: true,
        },
      },
    },
  });
}

export async function findEventBriefById(
  id: string,
  tx: Prisma.TransactionClient = prisma,
) {
  return tx.eventBrief.findUnique({
    where: { id },
    include: {
      recommendations: {
        orderBy: { channel: "asc" },
      },
      plan: {
        include: {
          selections: true,
        },
      },
      assets: {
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
}
