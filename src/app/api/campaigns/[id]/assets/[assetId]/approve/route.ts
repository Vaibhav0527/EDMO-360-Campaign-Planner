import { NextRequest, NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors";
import { approveAsset } from "@/lib/services/asset.service";

interface RouteContext {
  params: Promise<{ id: string; assetId: string }>;
}

export async function POST(
  _request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const user = await requireMarketingUser();
    const { id, assetId } = await context.params;
    const brief = await approveAsset(user, id, assetId);
    return NextResponse.json({ brief });
  } catch (error) {
    return handleApiError(error);
  }
}
