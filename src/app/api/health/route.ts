import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { getSystemHealth } from "@/lib/services/health.service";

export async function GET(): Promise<NextResponse> {
  try {
    const health = await getSystemHealth();
    const statusCode = health.status === "ok" ? 200 : 503;
    return NextResponse.json(health, { status: statusCode });
  } catch (error) {
    return handleApiError(error);
  }
}
