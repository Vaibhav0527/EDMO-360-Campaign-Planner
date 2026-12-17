import { NextRequest, NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors";
import { listAuditLogs } from "@/lib/repositories/audit.repository";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requireMarketingUser();
    const briefId = request.nextUrl.searchParams.get("briefId") ?? undefined;
    const logs = await listAuditLogs(briefId);
    return NextResponse.json({ logs });
  } catch (error) {
    return handleApiError(error);
  }
}
