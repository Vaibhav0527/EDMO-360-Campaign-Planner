import { prisma } from "@/lib/db/prisma";

export interface SystemHealthStatus {
  status: "ok" | "degraded";
  database: "connected" | "disconnected";
  timestamp: string;
  counts?: {
    users: number;
    briefs: number;
    auditLogs: number;
  };
  error?: string;
}

export async function getSystemHealth(): Promise<SystemHealthStatus> {
  const timestamp = new Date().toISOString();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const [users, briefs, auditLogs] = await Promise.all([
      prisma.user.count(),
      prisma.eventBrief.count(),
      prisma.auditLog.count(),
    ]);
    return {
      status: "ok",
      database: "connected",
      timestamp,
      counts: { users, briefs, auditLogs },
    };
  } catch (error) {
    return {
      status: "degraded",
      database: "disconnected",
      timestamp,
      error:
        error instanceof Error ? error.message : "Database connection failed",
    };
  }
}
