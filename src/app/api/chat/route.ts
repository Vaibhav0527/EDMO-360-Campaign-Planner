import { withChatDeadline } from "@/lib/providers/text-generator/gemini-provider";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireMarketingUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleChatCommand } from "@/lib/services/chat-planner.service";

export const maxDuration = 60;

const chatRequestSchema = z.object({
  message: z.string().max(1000).optional(),
  briefId: z.string().nullable().optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().max(1000),
      }),
    )
    .max(12)
    .optional(),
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
    enforceRateLimit(user.id, "chat", { maxRequests: 25, windowMs: 60_000 });
    const body = chatRequestSchema.parse(await request.json());
    const result = await withChatDeadline(() => handleChatCommand(user, body));
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
