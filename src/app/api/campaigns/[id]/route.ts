import { NextRequest, NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError, NotFoundError } from "@/lib/errors";
import { findEventBriefById } from "@/lib/repositories/brief.repository";
import { updateEventBrief } from "@/lib/services/campaign-planner.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(
  _request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    await requireMarketingUser();
    const { id } = await context.params;
    const brief = await findEventBriefById(id);
    if (!brief) {
      throw new NotFoundError("Event brief not found", { briefId: id });
    }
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
    const { id } = await context.params;
    const body = await request.json();
    const brief = await updateEventBrief(user, id, body);
    return NextResponse.json({ brief });
  } catch (error) {
    return handleApiError(error);
  }
}
