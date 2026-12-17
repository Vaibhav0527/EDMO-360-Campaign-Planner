import { CampaignChannel, GeneratorProviderType } from "@prisma/client";
import {
  CHANNEL_COPY_LIMITS,
  type BriefContext,
  type GeneratedAdCopyContent,
  type GeneratedLandingPageContent,
  type GeneratedRegistrationFormContent,
  type GenerationProvider,
} from "@/lib/providers/text-generator/types";

function clampText(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) {
    return clean;
  }
  return `${clean.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function formatEventDate(date: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: timezone || "America/New_York",
      timeZoneName: "short",
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

export class TemplateGenerationProvider implements GenerationProvider {
  public readonly providerType = GeneratorProviderType.TEMPLATE;

  public async generateAdCopy(
    brief: BriefContext,
    channel: CampaignChannel,
  ): Promise<GeneratedAdCopyContent> {
    const limits = CHANNEL_COPY_LIMITS[channel];
    const program = brief.program.trim();
    const eventType = brief.eventType.trim();
    const dateLabel = formatEventDate(brief.dateTime, brief.timezone);

    switch (channel) {
      case CampaignChannel.GOOGLE_SEARCH:
        return {
          headline: clampText(
            `${program} ${eventType}`,
            limits.headlineMax,
          ),
          description: clampText(
            `Join ${brief.institution} on ${dateLabel}. Explore curriculum & admissions Q&A.`,
            limits.descriptionMax,
          ),
          primaryText: clampText(
            `${brief.institution} ${program} ${eventType} — ${dateLabel}. Register online.`,
            limits.primaryTextMax,
          ),
          cta: "Register Now",
        };

      case CampaignChannel.LINKEDIN:
        return {
          headline: clampText(
            `${brief.institution}: ${program} ${eventType}`,
            limits.headlineMax,
          ),
          description: clampText(
            `Live session on ${dateLabel}. Meet faculty and review curriculum details.`,
            limits.descriptionMax,
          ),
          primaryText: clampText(
            `Built for ${brief.audience}. Join ${brief.institution} for "${brief.title}" on ${dateLabel} to explore the ${program} curriculum.`,
            limits.primaryTextMax,
          ),
          cta: "Save Your Seat",
        };

      case CampaignChannel.META:
        return {
          headline: clampText(
            `Explore ${program} Live`,
            limits.headlineMax,
          ),
          description: clampText(
            `${brief.institution} ${eventType} · ${dateLabel}`,
            limits.descriptionMax,
          ),
          primaryText: clampText(
            `Considering ${program}? Join ${brief.institution} on ${dateLabel} for faculty insights and application tips.`,
            limits.primaryTextMax,
          ),
          cta: "Register Free",
        };

      case CampaignChannel.RETARGETING:
        return {
          headline: clampText(
            `Still Exploring ${program}?`,
            limits.headlineMax,
          ),
          description: clampText(
            `Reserve your spot for "${brief.title}" on ${dateLabel}.`,
            limits.descriptionMax,
          ),
          primaryText: clampText(
            `Take the next step with ${brief.institution}. Join our ${program} ${eventType} on ${dateLabel} for live Q&A.`,
            limits.primaryTextMax,
          ),
          cta: "Complete Registration",
        };

      case CampaignChannel.ORGANIC:
        return {
          headline: clampText(
            `Join Us: ${brief.title}`,
            limits.headlineMax,
          ),
          description: clampText(
            `${brief.institution} ${program} ${eventType} on ${dateLabel}.`,
            limits.descriptionMax,
          ),
          primaryText: clampText(
            `We're hosting "${brief.title}" for ${brief.audience} on ${dateLabel}. Connect with ${brief.institution} faculty and admissions staff to learn about the ${program} experience.`,
            limits.primaryTextMax,
          ),
          cta: "Learn More & RSVP",
        };

      case CampaignChannel.EMAIL:
        return {
          headline: clampText(
            `Invitation: ${brief.title} (${program})`,
            limits.headlineMax,
          ),
          description: clampText(
            `Join ${brief.institution} live on ${dateLabel} for program & admissions Q&A.`,
            limits.descriptionMax,
          ),
          primaryText: clampText(
            `You're invited to "${brief.title}" on ${dateLabel}. Designed for ${brief.audience}, this ${eventType.toLowerCase()} covers ${program} coursework, schedule flexibility, and application steps with ${brief.institution} faculty.`,
            limits.primaryTextMax,
          ),
          cta: "RSVP for the Event",
        };
    }
  }

  public async generateLandingPage(
    brief: BriefContext,
  ): Promise<GeneratedLandingPageContent> {
    const dateLabel = formatEventDate(brief.dateTime, brief.timezone);
    const program = brief.program.trim();

    return {
      title: `${brief.title} | ${brief.institution}`,
      heroHeadline: `${brief.title}`,
      heroSubheadline: `Hosted by ${brief.institution} · ${program} ${brief.eventType} on ${dateLabel}`,
      eventSummary: `Designed for ${brief.audience}, this ${brief.eventType.toLowerCase()} introduces the ${program} curriculum, learning format, and admissions timeline at ${brief.institution}.`,
      valuePropositions: [
        `Live faculty overview of ${program} coursework and learning outcomes`,
        `Transparent walkthrough of ${brief.institution} admissions requirements and deadlines`,
        `Interactive Q&A with enrollment advisors and program staff`,
      ],
      ctaLabel: `Register for ${brief.eventType}`,
      contactEmail: "admissions@connected.example.edu",
    };
  }

  public async generateRegistrationForm(
    brief: BriefContext,
  ): Promise<GeneratedRegistrationFormContent> {
    return {
      title: `Register: ${brief.title}`,
      fields: [
        {
          name: "full_name",
          label: "Full Name",
          type: "text",
          required: true,
        },
        {
          name: "email",
          label: "Email Address",
          type: "email",
          required: true,
        },
        {
          name: "program_interest",
          label: `Program of Interest (${brief.program})`,
          type: "select",
          required: true,
        },
        {
          name: "start_term",
          label: "Intended Start Term",
          type: "select",
          required: false,
        },
        {
          name: "email_consent",
          label: "Email Communications Consent",
          type: "checkbox",
          required: true,
        },
      ],
      hasEmailConsentField: true,
      emailConsentText: `Yes, I agree to receive event reminders and ${brief.program} updates from ${brief.institution} via email. I can unsubscribe at any time.`,
      submitLabel: "Complete Event Registration",
    };
  }
}
