import { NextRequest, NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors";
import { listEventBriefs } from "@/lib/repositories/brief.repository";
import { createEventBrief } from "@/lib/services/campaign-planner.service";

export async function GET(): Promise<NextResponse> {
  try {
    await requireMarketingUser();
    const briefs = await listEventBriefs();
    return NextResponse.json({ campaigns: briefs });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await requireMarketingUser();
    const body = await request.json();
    const generateRecommendations = Boolean(body?.generateRecommendations);
    const brief = await createEventBrief(user, body, {
      generateRecommendations,
    });
    return NextResponse.json({ brief }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
