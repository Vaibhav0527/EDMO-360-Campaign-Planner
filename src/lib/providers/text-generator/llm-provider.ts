import { CampaignChannel, GeneratorProviderType } from "@prisma/client";
import { TemplateGenerationProvider } from "@/lib/providers/text-generator/template-provider";
import type {
  BriefContext,
  GeneratedAdCopyContent,
  GeneratedLandingPageContent,
  GeneratedRegistrationFormContent,
  GenerationProvider,
} from "@/lib/providers/text-generator/types";

/**
 * Optional LLM-backed provider reading API keys exclusively from environment variables.
 * Never commits keys. Falls back to TemplateGenerationProvider if no key is configured.
 */
export class LLMGenerationProvider implements GenerationProvider {
  public readonly providerType = GeneratorProviderType.LLM;
  private readonly fallback = new TemplateGenerationProvider();

  constructor(
    private readonly config: {
      openAiApiKey?: string;
      geminiApiKey?: string;
    } = {},
  ) {}

  private hasKey(): boolean {
    return Boolean(this.config.openAiApiKey || this.config.geminiApiKey);
  }

  public async generateAdCopy(
    brief: BriefContext,
    channel: CampaignChannel,
  ): Promise<GeneratedAdCopyContent> {
    if (!this.hasKey()) {
      return this.fallback.generateAdCopy(brief, channel);
    }
    // Structured prompt execution would run here when an env key is supplied.
    return this.fallback.generateAdCopy(brief, channel);
  }

  public async generateLandingPage(
    brief: BriefContext,
  ): Promise<GeneratedLandingPageContent> {
    if (!this.hasKey()) {
      return this.fallback.generateLandingPage(brief);
    }
    return this.fallback.generateLandingPage(brief);
  }

  public async generateRegistrationForm(
    brief: BriefContext,
  ): Promise<GeneratedRegistrationFormContent> {
    if (!this.hasKey()) {
      return this.fallback.generateRegistrationForm(brief);
    }
    return this.fallback.generateRegistrationForm(brief);
  }
}
