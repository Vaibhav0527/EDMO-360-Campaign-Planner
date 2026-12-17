import { NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors";
import { listEventBriefs } from "@/lib/repositories/brief.repository";

export async function GET(): Promise<NextResponse> {
  try {
    await requireMarketingUser();
    const briefs = await listEventBriefs();
    return NextResponse.json({ campaigns: briefs });
  } catch (error) {
    return handleApiError(error);
  }
}
