"use client";

import { eventInstant, eventLocalTime } from "@/lib/event-time";
import { useState } from "react";
import { AlertCircle, CheckCircle2, Save, Sparkles } from "lucide-react";
import { SUPPORTED_TIMEZONES } from "@/lib/validation/brief.schema";

export interface BriefFormValues {
  eventType: string;
  program: string;
  title: string;
  dateTimeLocal: string;
  timezone: string;
  audience: string;
  registrationGoal: string;
  paidBudget: string;
}

interface BriefFormProps {
  briefId: string | null;
  initialValues: BriefFormValues;
  isPlanApproved: boolean;
  isLaunched: boolean;
  onSaved: (savedBrief: unknown, goToPlan: boolean) => void;
}

const EVENT_TYPES = [
  "Webinar",
  "Info Session",
  "Virtual Fair",
  "Campus Visit",
  "Workshop",
];

export function buildBriefFormValues(brief?: {
  eventType: string;
  program: string;
  title: string;
  dateTime: string;
  timezone: string;
  audience: string;
  registrationGoal: number;
  paidBudget: number;
}): BriefFormValues {
  if (!brief) {
    return {
      eventType: "Webinar",
      program: "",
      title: "",
      dateTimeLocal: "2027-02-15T18:00",
      timezone: "America/New_York",
      audience: "",
      registrationGoal: "100",
      paidBudget: "3000",
    };
  }
  return {
    eventType: brief.eventType,
    program: brief.program,
    title: brief.title,
    dateTimeLocal: eventLocalTime(brief.dateTime, brief.timezone || "America/New_York"),
    timezone: brief.timezone || "America/New_York",
    audience: brief.audience,
    registrationGoal: String(brief.registrationGoal),
    paidBudget: String(brief.paidBudget),
  };
}

export function BriefForm({
  briefId,
  initialValues,
  isPlanApproved,
  isLaunched,
  onSaved,
}: BriefFormProps) {
  const [values, setValues] = useState<BriefFormValues>(initialValues);
  const [submitting, setSubmitting] = useState<"draft" | "generate" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function validateClient(): string | null {
    if (values.eventType.trim().length < 2) {
      return "Event type must be at least 2 characters.";
    }
    if (values.program.trim().length < 2) {
      return "Program is required.";
    }
    if (values.title.trim().length < 3) {
      return "Event title must be at least 3 characters.";
    }
    if (values.audience.trim().length < 3) {
      return "Target audience must be at least 3 characters.";
    }
    const goal = Number(values.registrationGoal);
    if (!Number.isInteger(goal) || goal < 1) {
      return "Registration goal must be a whole number of at least 1.";
    }
    const budget = Number(values.paidBudget);
    if (!Number.isInteger(budget) || budget < 0) {
      return "Paid advertising budget must be a non-negative whole dollar amount.";
    }
    return null;
  }

  async function handleSave(goToPlan: boolean) {
    setError(null);
    setNotice(null);

    const clientError = validateClient();
    if (clientError) {
      setError(clientError);
      return;
    }

    let dateTime: string;
    try {
      dateTime = eventInstant(values.dateTimeLocal, values.timezone);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid event time.");
      return;
    }

    setSubmitting(goToPlan ? "generate" : "draft");
    try {
      const payload = {
        eventType: values.eventType.trim(),
        program: values.program.trim(),
        title: values.title.trim(),
        dateTime,
        timezone: values.timezone,
        audience: values.audience.trim(),
        registrationGoal: Number(values.registrationGoal),
        paidBudget: Number(values.paidBudget),
      };

      const saveRes = await fetch(
        briefId ? `/api/campaigns/${briefId}` : "/api/campaigns",
        {
          method: briefId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            !briefId && goToPlan
              ? { ...payload, generateRecommendations: true }
              : payload,
          ),
        },
      );
      const saveData = await saveRes.json();
      if (!saveRes.ok) {
        setError(saveData?.error?.message ?? "Failed to save event brief.");
        setSubmitting(null);
        return;
      }

      let finalBrief = saveData.brief;
      if (briefId && goToPlan) {
        const recRes = await fetch(
          `/api/campaigns/${finalBrief.id}/recommendations`,
          { method: "POST" },
        );
        const recData = await recRes.json();
        if (!recRes.ok) {
          setError(
            recData?.error?.message ??
              "Brief saved, but recommendation generation failed.",
          );
          onSaved(finalBrief, false);
          setSubmitting(null);
          return;
        }
        finalBrief = recData.brief;
      } else if (!goToPlan) {
        setNotice("Event brief draft saved to PostgreSQL.");
      }

      onSaved(finalBrief, goToPlan);
    } catch {
      setError("Network error while saving event brief.");
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className="rounded-lg border border-[#E0E5E2] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E0E5E2] pb-3">
        <div>
          <h2 className="text-sm font-semibold text-[#17221E]">
            {briefId ? "Event Brief Details" : "Create New Event Brief"}
          </h2>
          <p className="mt-0.5 text-xs text-[#68736E]">
            All fields persist in PostgreSQL and survive page reloads.
          </p>
        </div>
        {isPlanApproved ? (
          <span className="rounded border border-[#F5D0A9] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-medium text-[#92400E]">
            Editing material fields revokes existing plan approval
          </span>
        ) : null}
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-md border border-[#F3D0D0] bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? (
        <div className="mt-4 flex items-start gap-2 rounded-md border border-[#B7DFCE] bg-[#E6F2ED] px-3 py-2.5 text-xs text-[#176B50]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave(true);
        }}
        className="mt-4 space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="brief-event-type"
              className="block text-xs font-medium text-[#17221E]"
            >
              Event Type
            </label>
            <select
              id="brief-event-type"
              disabled={isLaunched}
              value={values.eventType}
              onChange={(e) =>
                setValues((v) => ({ ...v, eventType: e.target.value }))
              }
              className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-2 text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none disabled:bg-[#F7F8FA]"
            >
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="brief-program"
              className="block text-xs font-medium text-[#17221E]"
            >
              Academic Program
            </label>
            <input
              id="brief-program"
              type="text"
              required
              disabled={isLaunched}
              value={values.program}
              onChange={(e) =>
                setValues((v) => ({ ...v, program: e.target.value }))
              }
              placeholder="e.g., Online MBA, MS Data Science, Nursing BSN"
              className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-2 text-xs text-[#17221E] placeholder:text-[#9CA3AF] focus:border-[#176B50] focus:outline-none disabled:bg-[#F7F8FA]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="brief-title"
            className="block text-xs font-medium text-[#17221E]"
          >
            Event Title
          </label>
          <input
            id="brief-title"
            type="text"
            required
            disabled={isLaunched}
            value={values.title}
            onChange={(e) => setValues((v) => ({ ...v, title: e.target.value }))}
            placeholder="e.g., Online MBA Spring Information Webinar"
            className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-2 text-xs text-[#17221E] placeholder:text-[#9CA3AF] focus:border-[#176B50] focus:outline-none disabled:bg-[#F7F8FA]"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="brief-datetime"
              className="block text-xs font-medium text-[#17221E]"
            >
              Date &amp; Time
            </label>
            <input
              id="brief-datetime"
              type="datetime-local"
              required
              disabled={isLaunched}
              value={values.dateTimeLocal}
              onChange={(e) =>
                setValues((v) => ({ ...v, dateTimeLocal: e.target.value }))
              }
              className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-2 font-mono text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none disabled:bg-[#F7F8FA]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="brief-timezone"
              className="block text-xs font-medium text-[#17221E]"
            >
              Timezone
            </label>
            <select
              id="brief-timezone"
              disabled={isLaunched}
              value={values.timezone}
              onChange={(e) =>
                setValues((v) => ({ ...v, timezone: e.target.value }))
              }
              className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-2 font-mono text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none disabled:bg-[#F7F8FA]"
            >
              {SUPPORTED_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="brief-audience"
            className="block text-xs font-medium text-[#17221E]"
          >
            Target Audience
          </label>
          <textarea
            id="brief-audience"
            rows={2}
            required
            disabled={isLaunched}
            value={values.audience}
            onChange={(e) =>
              setValues((v) => ({ ...v, audience: e.target.value }))
            }
            placeholder="e.g., Working professionals with 3-8 years of experience exploring flexible graduate degrees"
            className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-2 text-xs text-[#17221E] placeholder:text-[#9CA3AF] focus:border-[#176B50] focus:outline-none disabled:bg-[#F7F8FA]"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="brief-goal"
              className="block text-xs font-medium text-[#17221E]"
            >
              Registration Goal
            </label>
            <input
              id="brief-goal"
              type="number"
              min={1}
              step={1}
              required
              disabled={isLaunched}
              value={values.registrationGoal}
              onChange={(e) =>
                setValues((v) => ({ ...v, registrationGoal: e.target.value }))
              }
              className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-2 font-mono text-xs tabular-nums text-[#17221E] focus:border-[#176B50] focus:outline-none disabled:bg-[#F7F8FA]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="brief-budget"
              className="block text-xs font-medium text-[#17221E]"
            >
              Paid Advertising Budget (USD)
            </label>
            <input
              id="brief-budget"
              type="number"
              min={0}
              step={1}
              required
              disabled={isLaunched}
              value={values.paidBudget}
              onChange={(e) =>
                setValues((v) => ({ ...v, paidBudget: e.target.value }))
              }
              className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-2 font-mono text-xs tabular-nums text-[#17221E] focus:border-[#176B50] focus:outline-none disabled:bg-[#F7F8FA]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E0E5E2] pt-4">
          <button
            type="button"
            disabled={submitting !== null || isLaunched}
            onClick={() => void handleSave(false)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E0E5E2] bg-white px-3.5 py-2 text-xs font-medium text-[#17221E] transition-colors hover:bg-[#F7F8FA] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5 text-[#68736E]" />
            <span>{submitting === "draft" ? "Saving..." : "Save Draft"}</span>
          </button>

          <button
            type="submit"
            disabled={submitting !== null || isLaunched}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#176B50] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#125640] disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {submitting === "generate"
                ? "Generating Plan..."
                : "Save & Generate Recommendations"}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
