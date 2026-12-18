import { CampaignChannel } from "@prisma/client";
import { z } from "zod";
import {
  GeminiGenerationProvider,
  isGeminiConfigured,
} from "@/lib/providers/text-generator";

export interface RecommendationBriefInput {
  eventType: string;
  program: string;
  title: string;
  audience: string;
  registrationGoal: number;
  paidBudget: number;
}

export interface GeneratedRecommendationOption {
  channel: CampaignChannel;
  audience: string;
  reason: string;
  recommendedBudget: number;
  editedBudget: number;
  costPerRegistration: number;
  estimatedRegistrations: number;
  isSelected: boolean;
}

/**
 * Fictional planning assumptions for channel cost per registration (USD).
 * Displayed explicitly as planning assumptions, not real performance predictions.
 */
export const FICTIONAL_CHANNEL_CPR: Record<CampaignChannel, number> = {
  LINKEDIN: 32,
  GOOGLE_SEARCH: 30,
  META: 25,
  RETARGETING: 16,
  ORGANIC: 0,
  EMAIL: 0,
};

export const CPR_DISCLAIMER =
  "Cost per registration (CPR) values are fictional planning assumptions for Connected University, not real performance predictions.";

/**
 * Calculates estimated registrations as floor(budget / CPR).
 * Zero-budget or zero-CPR channels (e.g., Organic, Email) always return 0
 * without inventing paid registrations.
 */
export function computeEstimatedRegistrations(
  budget: number,
  costPerRegistration: number,
): number {
  if (
    !Number.isFinite(budget) ||
    !Number.isFinite(costPerRegistration) ||
    budget <= 0 ||
    costPerRegistration <= 0
  ) {
    return 0;
  }
  return Math.floor(budget / costPerRegistration);
}

function isGraduateOrProfessionalProgram(program: string): boolean {
  const lower = program.toLowerCase();
  return (
    lower.includes("mba") ||
    lower.includes("ms ") ||
    lower.includes("m.s.") ||
    lower.includes("master") ||
    lower.includes("executive") ||
    lower.includes("graduate") ||
    lower.includes("data science")
  );
}

function isHighTouchEvent(eventType: string): boolean {
  const lower = eventType.toLowerCase();
  return (
    lower.includes("webinar") ||
    lower.includes("fair") ||
    lower.includes("info")
  );
}

interface ChannelWeightSpec {
  channel: CampaignChannel;
  weight: number;
  defaultSelected: boolean;
  buildAudience: (brief: RecommendationBriefInput) => string;
  buildReason: (brief: RecommendationBriefInput) => string;
}

function buildChannelCatalog(
  brief: RecommendationBriefInput,
): Record<CampaignChannel, ChannelWeightSpec> {
  const program = brief.program.trim();
  const eventType = brief.eventType.trim().toLowerCase();

  return {
    LINKEDIN: {
      channel: CampaignChannel.LINKEDIN,
      weight: isGraduateOrProfessionalProgram(program) ? 0.4 : 0.2,
      defaultSelected: isGraduateOrProfessionalProgram(program),
      buildAudience: () =>
        `Working professionals and career-advancers matching ${program} (${brief.audience})`,
      buildReason: () =>
        `Targets career-motivated professionals by role and industry for ${program} ${eventType} conversions.`,
    },
    GOOGLE_SEARCH: {
      channel: CampaignChannel.GOOGLE_SEARCH,
      weight: 0.3,
      defaultSelected: true,
      buildAudience: () =>
        `High-intent prospective students actively searching for ${program} ${eventType}s`,
      buildReason: () =>
        `Captures bottom-of-funnel searchers comparing ${program} options at Connected University.`,
    },
    META: {
      channel: CampaignChannel.META,
      weight: isGraduateOrProfessionalProgram(program) ? 0.2 : 0.35,
      defaultSelected: !isGraduateOrProfessionalProgram(program) || brief.paidBudget >= 2500,
      buildAudience: () =>
        `Lookalike and interest-based prospective students for ${program}`,
      buildReason: () =>
        `Expands top-of-funnel reach for the ${program} ${eventType} at a moderate assumed CPR.`,
    },
    RETARGETING: {
      channel: CampaignChannel.RETARGETING,
      weight: 0.1,
      defaultSelected: brief.paidBudget >= 1500,
      buildAudience: () =>
        `Recent Connected University ${program} page visitors (last 30 days)`,
      buildReason: () =>
        `Re-engages warm site visitors who explored ${program} but have not registered yet.`,
    },
    ORGANIC: {
      channel: CampaignChannel.ORGANIC,
      weight: 0,
      defaultSelected: false,
      buildAudience: () =>
        `Connected University social followers and alumni networks interested in ${program}`,
      buildReason: () =>
        `Zero-media-spend organic amplification for the ${eventType}; does not invent paid registrations.`,
    },
    EMAIL: {
      channel: CampaignChannel.EMAIL,
      weight: 0,
      defaultSelected: true,
      buildAudience: () =>
        `Existing Connected University inquiry and nurture list for ${program}`,
      buildReason: () =>
        `Zero-media-spend direct nurture invite to warm inquiries; paid registrations remain 0.`,
    },
  };
}

/**
 * Deterministically generates 4 to 6 contextually relevant campaign options
 * from an EventBrief, allocating paidBudget across paid channels without drift.
 */
export function generateDeterministicRecommendations(
  brief: RecommendationBriefInput,
): GeneratedRecommendationOption[] {
  const catalog = buildChannelCatalog(brief);
  const isGrad = isGraduateOrProfessionalProgram(brief.program);
  const isHighTouch = isHighTouchEvent(brief.eventType);

  const selectedChannels: CampaignChannel[] = [];
  if (isGrad) {
    selectedChannels.push(
      CampaignChannel.LINKEDIN,
      CampaignChannel.GOOGLE_SEARCH,
      CampaignChannel.META,
      CampaignChannel.RETARGETING,
      CampaignChannel.EMAIL,
    );
    if (brief.registrationGoal >= 120 || isHighTouch) {
      selectedChannels.push(CampaignChannel.ORGANIC);
    }
  } else {
    selectedChannels.push(
      CampaignChannel.META,
      CampaignChannel.GOOGLE_SEARCH,
      CampaignChannel.RETARGETING,
      CampaignChannel.ORGANIC,
      CampaignChannel.EMAIL,
    );
    if (brief.paidBudget >= 3000) {
      selectedChannels.push(CampaignChannel.LINKEDIN);
    }
  }

  // Ensure 4-6 options
  const channels = selectedChannels.slice(0, 6);
  const paidSpecs = channels
    .map((ch) => catalog[ch])
    .filter((spec) => FICTIONAL_CHANNEL_CPR[spec.channel] > 0);

  const totalPaidWeight = paidSpecs.reduce((sum, s) => sum + s.weight, 0);
  const budgetsByChannel = new Map<CampaignChannel, number>();

  if (brief.paidBudget > 0 && paidSpecs.length > 0 && totalPaidWeight > 0) {
    let allocated = 0;
    paidSpecs.forEach((spec, idx) => {
      if (idx === paidSpecs.length - 1) {
        budgetsByChannel.set(spec.channel, Math.max(0, brief.paidBudget - allocated));
      } else {
        const share = Math.round((brief.paidBudget * spec.weight) / totalPaidWeight);
        budgetsByChannel.set(spec.channel, share);
        allocated += share;
      }
    });
  } else {
    for (const ch of channels) {
      budgetsByChannel.set(ch, 0);
    }
  }

  return channels.map((ch) => {
    const spec = catalog[ch];
    const cpr = FICTIONAL_CHANNEL_CPR[ch];
    const budget = cpr > 0 ? (budgetsByChannel.get(ch) ?? 0) : 0;

    return {
      channel: ch,
      audience: spec.buildAudience(brief),
      reason: spec.buildReason(brief),
      recommendedBudget: budget,
      editedBudget: budget,
      costPerRegistration: cpr,
      estimatedRegistrations: computeEstimatedRegistrations(budget, cpr),
      isSelected: spec.defaultSelected,
    };
  });
}

const aiRecommendationSchema = z.object({
  recommendations: z
    .array(
      z.object({
        channel: z.nativeEnum(CampaignChannel),
        audience: z.string().trim().min(10).max(220),
        reason: z.string().trim().min(10).max(280),
        isSelected: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(6),
});

export interface EnhancedRecommendationResult {
  recommendations: GeneratedRecommendationOption[];
  providerLabel: string;
  usedFallback: boolean;
}

/**
 * Enhances deterministic recommendations with Gemini AI audience targeting and reasoning
 * when LLM mode is configured. Budget math, CPR, and registration estimates remain
 * 100% deterministic on the server.
 */
export async function generateEnhancedRecommendations(
  brief: RecommendationBriefInput,
): Promise<EnhancedRecommendationResult> {
  const baseline = generateDeterministicRecommendations(brief);
  if (!isGeminiConfigured()) {
    return {
      recommendations: baseline,
      providerLabel: "Template Fallback",
      usedFallback: false,
    };
  }

  try {
    const gemini = new GeminiGenerationProvider({
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL,
    });
    const channelList = baseline.map((item) => item.channel).join(", ");
    const prompt = [
      `You are a higher-education enrollment strategist for Connected University.`,
      `Enhance audience targeting and recommendation rationale for these channels: ${channelList}.`,
      `Event brief: ${brief.program} ${brief.eventType} ("${brief.title}"), target audience "${brief.audience}", registration goal ${brief.registrationGoal}, paid budget $${brief.paidBudget} USD.`,
      `Rules:`,
      `- Return an entry for each channel from [${channelList}].`,
      `- Never invent budgets, CPR numbers, or registration guarantees.`,
      `- Never promise guaranteed admission, employment, or salary outcomes.`,
      `Return ONLY JSON: { "recommendations": [{ "channel": "...", "audience": "...", "reason": "...", "isSelected": true|false }] }.`,
    ].join("\n");

    const ai = await gemini.requestStructuredJson(prompt, aiRecommendationSchema, {
      temperature: 0.35,
      maxOutputTokens: 768,
    });
    const byChannel = new Map(ai.recommendations.map((r) => [r.channel, r]));

    const merged = baseline.map((item) => {
      const override = byChannel.get(item.channel);
      if (!override) return item;
      return {
        ...item,
        audience: override.audience,
        reason: override.reason,
        isSelected:
          typeof override.isSelected === "boolean"
            ? override.isSelected
            : item.isSelected,
      };
    });

    // Ensure at least one channel stays selected even if AI suggests all false
    if (!merged.some((m) => m.isSelected) && merged.length > 0) {
      merged[0].isSelected = true;
    }

    return {
      recommendations: merged,
      providerLabel: `Gemini AI (${gemini.model})`,
      usedFallback: false,
    };
  } catch (error) {
    console.warn("Gemini recommendation enhancement unavailable, using deterministic baseline:", error);
    return {
      recommendations: baseline,
      providerLabel: "Template Fallback",
      usedFallback: true,
    };
  }
}
