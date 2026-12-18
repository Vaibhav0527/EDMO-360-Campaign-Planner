import { NextRequest, NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import { regenerateAsset } from "@/lib/services/asset.service";

interface RouteContext {
  params: Promise<{ id: string; assetId: string }>;
}

export const maxDuration = 60;

export async function POST(
  _request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const user = await requireMarketingUser();
    enforceRateLimit(user.id, "ai-assets-regenerate", {
      maxRequests: 20,
      windowMs: 60_000,
    });
    const { id, assetId } = await context.params;
    const brief = await regenerateAsset(user, id, assetId);
    return NextResponse.json({ brief });
  } catch (error) {
    return handleApiError(error);
  }
}
