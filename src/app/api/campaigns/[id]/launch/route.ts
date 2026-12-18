import { NextRequest, NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors";
import { launchCampaign } from "@/lib/services/launch.service";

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
    const result = await launchCampaign(user, id);
    return NextResponse.json({
      brief: result.brief,
      alreadyLaunched: result.alreadyLaunched,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
