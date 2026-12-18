import { NextRequest, NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors";
import { updateAssetContent } from "@/lib/services/asset.service";

interface RouteContext {
  params: Promise<{ id: string; assetId: string }>;
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const user = await requireMarketingUser();
    const { id, assetId } = await context.params;
    const body = await request.json();
    const brief = await updateAssetContent(user, id, assetId, body?.content);
    return NextResponse.json({ brief });
  } catch (error) {
    return handleApiError(error);
  }
}
