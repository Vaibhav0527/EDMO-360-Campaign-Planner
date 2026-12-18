import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors";
import { handleChatCommand } from "@/lib/services/chat-planner.service";

const chatRequestSchema = z.object({
  message: z.string().max(500).optional(),
  briefId: z.string().nullable().optional(),
  confirmedAction: z
    .object({
      type: z.enum(["APPROVE_PLAN", "APPROVE_ALL_ASSETS", "LAUNCH_CAMPAIGN"]),
      briefId: z.string().min(1),
      summary: z.string(),
    })
    .nullable()
    .optional(),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await requireMarketingUser();
    const body = chatRequestSchema.parse(await request.json());
    const result = await handleChatCommand(user, body);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
