import { z } from "zod";

export const adCopyContentSchema = z.object({
  headline: z.string().trim().min(1, "Headline is required").max(300),
  description: z.string().trim().min(1, "Description is required").max(500),
  primaryText: z.string().trim().min(1, "Primary text is required").max(1000),
  cta: z.string().trim().min(1, "Call to action is required").max(80),
});

export const landingPageContentSchema = z.object({
  title: z.string().trim().min(1, "Page title is required").max(200),
  heroHeadline: z.string().trim().min(1, "Hero headline is required").max(200),
  heroSubheadline: z
    .string()
    .trim()
    .min(1, "Hero subheadline is required")
    .max(300),
  eventSummary: z.string().trim().min(1, "Event summary is required").max(1000),
  valuePropositions: z
    .array(z.string().trim().min(1).max(300))
    .min(1, "At least one benefit is required")
    .max(6),
  ctaLabel: z.string().trim().min(1, "CTA label is required").max(80),
  contactEmail: z.string().trim().email("Valid contact email is required"),
});

export const registrationFormFieldSchema = z.object({
  name: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(120),
  type: z.enum(["text", "email", "select", "checkbox"]),
  required: z.boolean(),
});

export const registrationFormContentSchema = z.object({
  title: z.string().trim().min(1, "Form title is required").max(200),
  fields: z.array(registrationFormFieldSchema).min(1, "At least one field is required"),
  hasEmailConsentField: z.boolean(),
  emailConsentText: z.string().trim().max(500),
  submitLabel: z.string().trim().min(1, "Submit button label is required").max(80),
});

export type AdCopyContentInput = z.infer<typeof adCopyContentSchema>;
export type LandingPageContentInput = z.infer<typeof landingPageContentSchema>;
export type RegistrationFormContentInput = z.infer<
  typeof registrationFormContentSchema
>;
