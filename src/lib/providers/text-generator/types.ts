import { CampaignChannel, GeneratorProviderType } from "@prisma/client";

export interface BriefContext {
  institution: string;
  eventType: string;
  program: string;
  title: string;
  dateTime: Date;
  timezone: string;
  audience: string;
  registrationGoal: number;
  paidBudget: number;
}

export interface GeneratedAdCopyContent {
  headline: string;
  description: string;
  primaryText: string;
  cta: string;
}

export interface GeneratedLandingPageContent {
  title: string;
  heroHeadline: string;
  heroSubheadline: string;
  eventSummary: string;
  valuePropositions: string[];
  ctaLabel: string;
  contactEmail: string;
}

export interface RegistrationFormField {
  name: string;
  label: string;
  type: "text" | "email" | "select" | "checkbox";
  required: boolean;
}

export interface GeneratedRegistrationFormContent {
  title: string;
  fields: RegistrationFormField[];
  hasEmailConsentField: boolean;
  emailConsentText: string;
  submitLabel: string;
}

export interface ChannelCopyLimits {
  headlineMax: number;
  descriptionMax: number;
  primaryTextMax: number;
}

export const CHANNEL_COPY_LIMITS: Record<CampaignChannel, ChannelCopyLimits> = {
  GOOGLE_SEARCH: { headlineMax: 30, descriptionMax: 90, primaryTextMax: 90 },
  META: { headlineMax: 40, descriptionMax: 90, primaryTextMax: 125 },
  LINKEDIN: { headlineMax: 70, descriptionMax: 100, primaryTextMax: 150 },
  RETARGETING: { headlineMax: 40, descriptionMax: 90, primaryTextMax: 125 },
  ORGANIC: { headlineMax: 80, descriptionMax: 120, primaryTextMax: 220 },
  EMAIL: { headlineMax: 60, descriptionMax: 90, primaryTextMax: 300 },
};

export interface GenerationProvider {
  readonly providerType: GeneratorProviderType;

  generateAdCopy(
    brief: BriefContext,
    channel: CampaignChannel,
  ): Promise<GeneratedAdCopyContent>;

  generateLandingPage(brief: BriefContext): Promise<GeneratedLandingPageContent>;

  generateRegistrationForm(
    brief: BriefContext,
  ): Promise<GeneratedRegistrationFormContent>;
}

export type TextGeneratorProvider = GenerationProvider;
