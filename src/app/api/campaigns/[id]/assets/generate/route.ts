import { NextRequest, NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import { generateAssetsForApprovedPlan } from "@/lib/services/asset.service";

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
    enforceRateLimit(user.id, "ai-assets-generate", {
      maxRequests: 12,
      windowMs: 60_000,
    });
    const { id } = await context.params;
    const brief = await generateAssetsForApprovedPlan(user, id);
    return NextResponse.json({ brief });
  } catch (error) {
    return handleApiError(error);
  }
}
