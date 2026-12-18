import { NextRequest, NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors";
import { listAuditLogs } from "@/lib/repositories/audit.repository";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requireMarketingUser();
    return NextResponse.json(await listAuditLogs(request.nextUrl.searchParams));
  } catch (error) {
    return handleApiError(error);
  }
}
