import { NextRequest, NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  generateRecommendationsForBrief,
  saveRecommendationEdits,
} from "@/lib/services/campaign-planner.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export const maxDuration = 60;

export async function POST(
  _request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const user = await requireMarketingUser();
    enforceRateLimit(user.id, "ai-recommendations", {
      maxRequests: 15,
      windowMs: 60_000,
    });
    const { id } = await context.params;
    const brief = await generateRecommendationsForBrief(user, id);
    return NextResponse.json({ brief });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const user = await requireMarketingUser();
    enforceRateLimit(user.id, "ai-recommendations", {
      maxRequests: 15,
      windowMs: 60_000,
    });
    const { id } = await context.params;
    const body = await request.json();
    const brief = await saveRecommendationEdits(user, id, body);
    return NextResponse.json({ brief });
  } catch (error) {
    return handleApiError(error);
  }
}
