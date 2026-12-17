import { CampaignChannel, GeneratorProviderType } from "@prisma/client";

export interface BriefContext {
  institution: string;
  eventType: string;
  program: string;
  title: string;
  dateTime: Date;
  audience: string;
  registrationGoal: number;
  paidBudget: number;
}

export interface GeneratedAdCopyContent {
  headline: string;
  description: string;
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

export interface GeneratedRegistrationFormContent {
  title: string;
  fields: Array<{
    name: string;
    label: string;
    type: "text" | "email" | "select" | "checkbox";
    required: boolean;
  }>;
  hasEmailConsentField: boolean;
  emailConsentText: string;
  submitLabel: string;
}

export interface TextGeneratorProvider {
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
