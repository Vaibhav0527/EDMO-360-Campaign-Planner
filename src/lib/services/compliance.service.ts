import { AssetType, CampaignChannel } from "@prisma/client";
import {
  CHANNEL_COPY_LIMITS,
  type GeneratedAdCopyContent,
  type GeneratedLandingPageContent,
  type GeneratedRegistrationFormContent,
} from "@/lib/providers/text-generator/types";

export interface ComplianceViolation {
  ruleId: string;
  assetId: string;
  field: string;
  severity: "ERROR";
  explanation: string;
  suggestedCorrection: string;
}

export interface ComplianceEvaluationResult {
  passed: boolean;
  violations: ComplianceViolation[];
}

interface ProhibitedClaimRule {
  ruleId: string;
  pattern: RegExp;
  passivePattern: RegExp;
  explanation: string;
  suggestedCorrection: string;
}

/**
 * Deterministic prohibited-claim patterns for university admissions compliance.
 *
 * Limitations: Deterministic regex/phrase rules catch known wording variations
 * reliably offline without external LLM latency, but cannot detect novel
 * paraphrasing, implicit sarcasm, or text embedded inside external images.
 * Final human review remains mandatory before launch.
 */
const PROHIBITED_CLAIM_RULES: ProhibitedClaimRule[] = [
  {
    ruleId: "PROHIBITED_ADMISSION_GUARANTEE",
    passivePattern: /\b(?:admissions?|acceptance)\s+(?:(?:is|are|will be)\s+)?(?:100%\s+)?(?:guaranteed|assured|promised)\b/i,
    pattern:
      /\b(guarantee[ds]?\s+(you\s+)?admission|assured\s+admission|100%\s+admission|automatic\s+admission|certain\s+admission|promise[ds]?\s+admission|guaranteed\s+acceptance|will\s+be\s+admitted)\b/i,
    explanation:
      "Text promises or guarantees university admission, which violates Connected University admissions compliance policy.",
    suggestedCorrection:
      "Replace with factual language such as 'Learn about admissions requirements and application timelines.'",
  },
  {
    ruleId: "PROHIBITED_EMPLOYMENT_OUTCOME",
    passivePattern: /\b(?:jobs?|employment|placement|career outcomes?)\s+(?:(?:is|are|will be)\s+)?(?:100%\s+)?(?:guaranteed|assured|promised)\b/i,
    pattern:
      /\b(guarantee[ds]?\s+(a\s+)?(job|jobs|employment|placement|career\s+outcomes?)|100%\s+(job\s+)?(placement|employment)|job\s+guarantee|employment\s+guarantee|assured\s+(job|placement|employment)|promise[ds]?\s+(you\s+)?(a\s+)?job)\b/i,
    explanation:
      "Text promises guaranteed employment, job placement, or career outcomes.",
    suggestedCorrection:
      "Describe career support resources or alumni services instead of promising employment outcomes.",
  },
  {
    ruleId: "PROHIBITED_SALARY_OUTCOME",
    passivePattern: /\b(?:salary|income|pay|compensation|raise)\s+(?:(?:is|are|will be)\s+)?(?:100%\s+)?(?:guaranteed|assured|promised)\b/i,
    pattern:
      /\b(guarantee[ds]?\s+(a\s+)?(salary|income|pay|compensation|raise)|assured\s+salary|promised\s+salary)\b/i,
    explanation:
      "Text promises a guaranteed salary or compensation outcome.",
    suggestedCorrection:
      "Remove salary guarantees and focus on curriculum skills and program structure.",
  },
];

function checkProhibitedClaims(
  assetId: string,
  field: string,
  value: string,
): ComplianceViolation[] {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return [];
  }

  const violations: ComplianceViolation[] = [];
  for (const rule of PROHIBITED_CLAIM_RULES) {
    if (rule.pattern.test(normalized) || rule.passivePattern.test(normalized)) {
      violations.push({
        ruleId: rule.ruleId,
        assetId,
        field,
        severity: "ERROR",
        explanation: rule.explanation,
        suggestedCorrection: rule.suggestedCorrection,
      });
    }
  }
  return violations;
}

function checkLengthLimit(
  assetId: string,
  channel: CampaignChannel,
  field: string,
  value: string,
  max: number,
  ruleId: string,
): ComplianceViolation | null {
  const length = value.trim().length;
  if (length <= max) {
    return null;
  }
  return {
    ruleId,
    assetId,
    field,
    severity: "ERROR",
    explanation: `${channel} ${field} is ${length} characters, exceeding the ${max}-character maximum.`,
    suggestedCorrection: `Shorten ${field} by ${length - max} character${length - max === 1 ? "" : "s"} to ${max} characters or fewer.`,
  };
}

export function evaluateAssetCompliance(input: {
  assetId: string;
  assetType: AssetType;
  channel: CampaignChannel | null;
  content: unknown;
}): ComplianceEvaluationResult {
  const violations: ComplianceViolation[] = [];

  if (input.assetType === AssetType.AD_COPY) {
    const ad = (input.content ?? {}) as Partial<GeneratedAdCopyContent>;
    const headline = ad.headline ?? "";
    const description = ad.description ?? "";
    const primaryText = ad.primaryText ?? "";
    const cta = ad.cta ?? "";

    if (input.channel) {
      const limits = CHANNEL_COPY_LIMITS[input.channel];
      const hErr = checkLengthLimit(
        input.assetId,
        input.channel,
        "headline",
        headline,
        limits.headlineMax,
        input.channel === CampaignChannel.GOOGLE_SEARCH
          ? "GOOGLE_HEADLINE_MAX_30"
          : `${input.channel}_HEADLINE_LIMIT`,
      );
      if (hErr) violations.push(hErr);

      const dErr = checkLengthLimit(
        input.assetId,
        input.channel,
        "description",
        description,
        limits.descriptionMax,
        input.channel === CampaignChannel.GOOGLE_SEARCH
          ? "GOOGLE_DESCRIPTION_MAX_90"
          : `${input.channel}_DESCRIPTION_LIMIT`,
      );
      if (dErr) violations.push(dErr);

      const pErr = checkLengthLimit(
        input.assetId,
        input.channel,
        "primaryText",
        primaryText,
        limits.primaryTextMax,
        `${input.channel}_PRIMARY_TEXT_LIMIT`,
      );
      if (pErr) violations.push(pErr);
    }

    violations.push(
      ...checkProhibitedClaims(input.assetId, "headline", headline),
      ...checkProhibitedClaims(input.assetId, "description", description),
      ...checkProhibitedClaims(input.assetId, "primaryText", primaryText),
      ...checkProhibitedClaims(input.assetId, "cta", cta),
    );
  } else if (input.assetType === AssetType.LANDING_PAGE) {
    const lp = (input.content ?? {}) as Partial<GeneratedLandingPageContent>;
    violations.push(
      ...checkProhibitedClaims(input.assetId, "title", lp.title ?? ""),
      ...checkProhibitedClaims(
        input.assetId,
        "heroHeadline",
        lp.heroHeadline ?? "",
      ),
      ...checkProhibitedClaims(
        input.assetId,
        "heroSubheadline",
        lp.heroSubheadline ?? "",
      ),
      ...checkProhibitedClaims(
        input.assetId,
        "eventSummary",
        lp.eventSummary ?? "",
      ),
      ...checkProhibitedClaims(input.assetId, "ctaLabel", lp.ctaLabel ?? ""),
    );
    for (const [idx, prop] of (lp.valuePropositions ?? []).entries()) {
      violations.push(
        ...checkProhibitedClaims(
          input.assetId,
          `valuePropositions[${idx}]`,
          prop,
        ),
      );
    }
  } else if (input.assetType === AssetType.REGISTRATION_FORM) {
    const form = (input.content ?? {}) as Partial<GeneratedRegistrationFormContent>;

    for (const [index, field] of (form.fields ?? []).entries()) {
      violations.push(
        ...checkProhibitedClaims(input.assetId, `fields[${index}].label`, field.label ?? ""),
      );
    }

    if (!form.hasEmailConsentField) {
      violations.push({
        ruleId: "MISSING_EMAIL_CONSENT_FIELD",
        assetId: input.assetId,
        field: "hasEmailConsentField",
        severity: "ERROR",
        explanation:
          "Registration form must include an explicit email-consent field before approval.",
        suggestedCorrection:
          "Enable 'Include explicit email-consent field' and provide clear opt-in consent copy.",
      });
    } else if ((form.emailConsentText ?? "").trim().length < 10) {
      violations.push({
        ruleId: "EMPTY_EMAIL_CONSENT_TEXT",
        assetId: input.assetId,
        field: "emailConsentText",
        severity: "ERROR",
        explanation:
          "Email-consent field is enabled, but consent text is missing or too short.",
        suggestedCorrection:
          "Provide clear opt-in consent text explaining email communications and unsubscribe rights.",
      });
    }

    violations.push(
      ...checkProhibitedClaims(input.assetId, "title", form.title ?? ""),
      ...checkProhibitedClaims(
        input.assetId,
        "emailConsentText",
        form.emailConsentText ?? "",
      ),
      ...checkProhibitedClaims(
        input.assetId,
        "submitLabel",
        form.submitLabel ?? "",
      ),
    );
    for (const [idx, field] of (form.fields ?? []).entries()) {
      violations.push(
        ...checkProhibitedClaims(
          input.assetId,
          `fields[${idx}].label`,
          field.label ?? "",
        ),
      );
    }
  }

  return {
    passed: violations.length === 0,
    violations,
  };
}

export const COMPLIANCE_LIMITATIONS_NOTE =
  "Compliance checks use deterministic rule and phrase matching. They reliably enforce character limits, consent fields, and known guarantee patterns offline, but cannot replace human review for novel paraphrasing or external media.";
