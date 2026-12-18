import { eventInstant } from "@/lib/event-time";
import { ValidationError } from "@/lib/errors";
import { AssetStatus } from "@prisma/client";
import type { AuthenticatedUser } from "@/lib/auth/roles";
import { findEventBriefById } from "@/lib/repositories/brief.repository";
import { approveAsset, generateAssetsForApprovedPlan } from "@/lib/services/asset.service";
import {
  approveCampaignPlan,
  createEventBrief,
} from "@/lib/services/campaign-planner.service";
import { launchCampaign } from "@/lib/services/launch.service";

export type PendingChatAction =
  | { type: "APPROVE_PLAN"; briefId: string; summary: string }
  | { type: "APPROVE_ALL_ASSETS"; briefId: string; summary: string }
  | { type: "LAUNCH_CAMPAIGN"; briefId: string; summary: string };

export interface ChatCommandResult {
  reply: string;
  brief?: Awaited<ReturnType<typeof findEventBriefById>>;
  pendingAction?: PendingChatAction | null;
}

export function parsePlainLanguageBrief(message: string, now = new Date()) {
  const lower = message.toLowerCase();

  let eventType = "Webinar";
  if (lower.includes("info session")) eventType = "Info Session";
  else if (lower.includes("fair")) eventType = "Virtual Fair";
  else if (lower.includes("campus")) eventType = "Campus Visit";
  else if (lower.includes("workshop")) eventType = "Workshop";

  const budgetMatch = message.match(/\$\s?([\d,]+)/);
  const paidBudget = budgetMatch
    ? Math.max(0, Number(budgetMatch[1].replace(/,/g, "")))
    : 3000;

  const goalMatch = message.match(/(\d+)\s+(?:registrations|registrants|leads|goal)/i);
  const registrationGoal = goalMatch ? Math.max(1, Number(goalMatch[1])) : 100;

  const programMatch = message.match(
    /(?:for\s+(?:the\s+)?)([A-Za-z0-9\s.&-]+?)(?:\s+on\s+|\s+with\s+|\s+at\s+|$)/i,
  );
  const program = programMatch?.[1]?.trim() || "Online MBA";

  const timezone = "America/New_York";
  const match = message.match(/\bon\s+([a-z]+)\s+(\d{1,2})\b(?:,?\s+(\d{4})\b)?/i);
  const monthName = match?.[1] ?? "Jan";
  const month = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"]
    .findIndex(name => [name, name.slice(0, 3)].some(n => n.toLowerCase() === monthName.toLowerCase())) + 1;
  const day = Number(match?.[2] ?? 14);
  const year = Number(match?.[3] ?? new Intl.DateTimeFormat("en-US", {
    year: "numeric", timeZone: timezone,
  }).format(now));
  function atSix(y: number) {
    const local = [y, String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
    return eventInstant(local + "T18:00", timezone);
  }
  let dateTime: string;
  try {
    dateTime = atSix(year);
    if (!match?.[3] && Date.parse(dateTime) <= now.getTime()) dateTime = atSix(year + 1);
  } catch {
    throw new ValidationError("Enter a valid event date, for example Jan 14, 2027.");
  }

  return {
    eventType,
    program,
    title: `${program} ${eventType}`,
    dateTime,
    timezone,
    audience: `Prospective ${program} students exploring Connected University`,
    registrationGoal,
    paidBudget,
  };
}

export async function handleChatCommand(
  user: AuthenticatedUser,
  input: {
    message?: string;
    briefId?: string | null;
    confirmedAction?: PendingChatAction | null;
  },
): Promise<ChatCommandResult> {
  // Execute explicitly confirmed approval or launch
  if (input.confirmedAction) {
    const action = input.confirmedAction;
    if (action.type === "APPROVE_PLAN") {
      const brief = await findEventBriefById(action.briefId);
      if (!brief) {
        return { reply: "Could not find the active brief to approve." };
      }
      const updated = await approveCampaignPlan(user, action.briefId, {
        selections: brief.recommendations.map((r) => ({
          recommendationId: r.id,
          editedBudget: r.editedBudget,
          isSelected: r.isSelected,
        })),
      });
      return {
        reply: "Campaign plan approved and persisted.",
        brief: updated,
        pendingAction: null,
      };
    }

    if (action.type === "APPROVE_ALL_ASSETS") {
      const brief = await findEventBriefById(action.briefId);
      if (!brief) {
        return { reply: "Could not find the active brief." };
      }
      for (const asset of brief.assets) {
        if (asset.status !== AssetStatus.APPROVED) {
          await approveAsset(user, action.briefId, asset.id);
        }
      }
      const updated = await findEventBriefById(action.briefId);
      return {
        reply: "All compliant assets have been approved.",
        brief: updated,
        pendingAction: null,
      };
    }

    if (action.type === "LAUNCH_CAMPAIGN") {
      const result = await launchCampaign(user, action.briefId);
      return {
        reply: result.alreadyLaunched
          ? "This campaign is already marked SIMULATED_LIVE."
          : "Simulated campaign launch complete (SIMULATED_LIVE).",
        brief: result.brief,
        pendingAction: null,
      };
    }
  }

  const msg = (input.message ?? "").trim();
  const lower = msg.toLowerCase();

  if (!msg) {
    return {
      reply:
        'Try: "Plan a webinar for the Online MBA on Jan 14 with $4,000", "approve plan", "generate assets", "approve assets", or "launch campaign".',
    };
  }

  // Plan creation command
  if (lower.startsWith("plan ") || lower.includes("create a brief")) {
    const parsed = parsePlainLanguageBrief(msg);
    const brief = await createEventBrief(user, parsed, {
      generateRecommendations: true,
    });
    return {
      reply: `Created "${parsed.title}" ($${parsed.paidBudget.toLocaleString()} budget, goal ${parsed.registrationGoal}) for ${new Date(parsed.dateTime).toLocaleString("en-US", { timeZone: parsed.timezone, dateStyle: "medium", timeStyle: "short" })} New York time and generated ${brief?.recommendations.length ?? 0} channel recommendations.`,
      brief,
      pendingAction: null,
    };
  }

  if (!input.briefId) {
    return {
      reply:
        'Select an existing brief or start with a command like: "Plan a webinar for the Online MBA on Jan 14 with $4,000".',
    };
  }

  if (lower.includes("approve") && lower.includes("plan")) {
    return {
      reply: "Please confirm before approving the campaign plan:",
      pendingAction: {
        type: "APPROVE_PLAN",
        briefId: input.briefId,
        summary: "Approve selected channel recommendations and paid budget.",
      },
    };
  }

  if (lower.includes("generate") && lower.includes("asset")) {
    const brief = await generateAssetsForApprovedPlan(user, input.briefId);
    return {
      reply: `Generated ${brief?.assets.length ?? 0} campaign assets using TemplateGenerationProvider.`,
      brief,
      pendingAction: null,
    };
  }

  if (lower.includes("approve") && lower.includes("asset")) {
    return {
      reply: "Please confirm before running compliance checks & approving all assets:",
      pendingAction: {
        type: "APPROVE_ALL_ASSETS",
        briefId: input.briefId,
        summary: "Validate compliance and approve all generated assets.",
      },
    };
  }

  if (lower.includes("launch")) {
    return {
      reply: "Please confirm before executing the simulated campaign launch:",
      pendingAction: {
        type: "LAUNCH_CAMPAIGN",
        briefId: input.briefId,
        summary: "Mark approved campaign as SIMULATED_LIVE (no external ad spend).",
      },
    };
  }

  return {
    reply:
      'Supported commands: "Plan a webinar for the Online MBA on Jan 14 with $4,000", "approve plan", "generate assets", "approve assets", or "launch campaign".',
  };
}
