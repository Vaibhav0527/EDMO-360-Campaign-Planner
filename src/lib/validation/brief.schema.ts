import { CampaignChannel } from "@prisma/client";
import { z } from "zod";

export const createBriefSchema = z.object({
  eventType: z.string().trim().min(2, "Event type is required").max(80),
  program: z.string().trim().min(2, "Program is required").max(120),
  title: z.string().trim().min(3, "Event title is required").max(160),
  dateTime: z.coerce.date({ message: "Valid event date and time are required" }),
  audience: z.string().trim().min(3, "Target audience is required").max(300),
  registrationGoal: z.coerce
    .number()
    .int("Registration goal must be a whole number")
    .min(1, "Registration goal must be at least 1")
    .max(100000),
  paidBudget: z.coerce
    .number()
    .int("Paid budget must be a whole dollar amount")
    .min(0, "Paid budget cannot be negative")
    .max(10000000),
});

export const updateRecommendationSchema = z.object({
  recommendationId: z.string().min(1),
  editedBudget: z.coerce.number().int().min(0).max(10000000),
  isSelected: z.boolean(),
});

export const approvePlanSchema = z.object({
  selections: z
    .array(updateRecommendationSchema)
    .min(1, "Select at least one campaign option before approving the plan"),
});

export const channelEnumSchema = z.nativeEnum(CampaignChannel);

export type CreateBriefInput = z.infer<typeof createBriefSchema>;
export type UpdateRecommendationInput = z.infer<typeof updateRecommendationSchema>;
export type ApprovePlanInput = z.infer<typeof approvePlanSchema>;
