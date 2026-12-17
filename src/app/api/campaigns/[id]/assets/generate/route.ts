import { NextRequest, NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors";
import { generateAssetsForApprovedPlan } from "@/lib/services/asset.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  _request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const user = await requireMarketingUser();
    const { id } = await context.params;
    const brief = await generateAssetsForApprovedPlan(user, id);
    return NextResponse.json({ brief });
  } catch (error) {
    return handleApiError(error);
  }
}
