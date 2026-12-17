import { CampaignChannel } from "@prisma/client";
import { z } from "zod";

export const SUPPORTED_TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Phoenix",
  "UTC",
] as const;

export const createBriefSchema = z.object({
  eventType: z.string().trim().min(2, "Event type is required").max(80),
  program: z.string().trim().min(2, "Program is required").max(120),
  title: z.string().trim().min(3, "Event title is required").max(160),
  dateTime: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  timezone: z.enum(SUPPORTED_TIMEZONES).default("America/New_York"),
  audience: z.string().trim().min(3, "Target audience is required").max(300),
  registrationGoal: z.coerce
    .number()
    .int("Registration goal must be a whole number")
    .min(1, "Registration goal must be at least 1")
    .max(100000, "Registration goal cannot exceed 100,000"),
  paidBudget: z.coerce
    .number()
    .int("Paid budget must be a whole dollar amount")
    .min(0, "Paid budget cannot be negative")
    .max(10000000, "Paid budget cannot exceed $10,000,000"),
});

export const updateBriefSchema = createBriefSchema.partial().extend({
  timezone: z.enum(SUPPORTED_TIMEZONES).optional(),
}).refine(
  (data) => Object.keys(data).length > 0,
  "At least one brief field must be provided",
);

export const updateRecommendationSchema = z.object({
  recommendationId: z.string().min(1, "Recommendation ID is required"),
  editedBudget: z.coerce
    .number()
    .int("Budget must be a whole dollar amount")
    .min(0, "Budget cannot be negative")
    .max(10000000, "Budget cannot exceed $10,000,000"),
  isSelected: z.boolean(),
});

export const saveRecommendationsSchema = z.object({
  recommendations: z
    .array(updateRecommendationSchema)
    .min(1, "At least one recommendation is required"),
});

export const approvePlanSchema = z.object({
  selections: z
    .array(updateRecommendationSchema)
    .min(1, "At least one recommendation must be included")
    .refine(
      (items) => items.some((item) => item.isSelected),
      "Select at least one campaign channel before approving the plan",
    ),
});

export const channelEnumSchema = z.nativeEnum(CampaignChannel);

export type CreateBriefInput = z.infer<typeof createBriefSchema>;
export type UpdateBriefInput = z.infer<typeof updateBriefSchema>;
export type UpdateRecommendationInput = z.infer<typeof updateRecommendationSchema>;
export type SaveRecommendationsInput = z.infer<typeof saveRecommendationsSchema>;
export type ApprovePlanInput = z.infer<typeof approvePlanSchema>;
