import { prisma } from "@/lib/db/prisma";

export interface SystemHealthStatus {
  status: "ok" | "degraded";
  database: "connected" | "disconnected";
  timestamp: string;
}

export async function getSystemHealth(): Promise<SystemHealthStatus> {
  const timestamp = new Date().toISOString();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      status: "ok",
      database: "connected",
      timestamp,
    };
  } catch (error) {
    console.error("[HEALTH_CHECK_ERROR]", error);
    return {
      status: "degraded",
      database: "disconnected",
      timestamp,
    };
  }
}
