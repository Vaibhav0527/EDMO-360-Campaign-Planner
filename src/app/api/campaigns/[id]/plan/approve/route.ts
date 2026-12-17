import { NextRequest, NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors";
import { approveCampaignPlan } from "@/lib/services/campaign-planner.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const user = await requireMarketingUser();
    const { id } = await context.params;
    const body = await request.json();
    const brief = await approveCampaignPlan(user, id, body);
    return NextResponse.json({ brief });
  } catch (error) {
    return handleApiError(error);
  }
}
