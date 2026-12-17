import { requireMarketingPageAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import {
  PlannerWorkspace,
  type PlannerBriefSummary,
} from "@/components/planner/PlannerWorkspace";

interface PlannerPageProps {
  searchParams: Promise<{ briefId?: string }>;
}

export default async function PlannerPage({ searchParams }: PlannerPageProps) {
  await requireMarketingPageAccess();
  const resolvedParams = await searchParams;

  const briefs = await prisma.eventBrief.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      recommendations: {
        orderBy: { channel: "asc" },
      },
    },
  });

  const serialized: PlannerBriefSummary[] = briefs.map((b) => ({
    id: b.id,
    institution: b.institution,
    eventType: b.eventType,
    program: b.program,
    title: b.title,
    dateTime: b.dateTime.toISOString(),
    audience: b.audience,
    registrationGoal: b.registrationGoal,
    paidBudget: b.paidBudget,
    workflowState: b.workflowState,
    recommendations: b.recommendations.map((r) => ({
      id: r.id,
      channel: r.channel,
      audience: r.audience,
      reason: r.reason,
      editedBudget: r.editedBudget,
      costPerRegistration: r.costPerRegistration.toString(),
      estimatedRegistrations: r.estimatedRegistrations,
      isSelected: r.isSelected,
    })),
  }));

  return (
    <PlannerWorkspace
      briefs={serialized}
      initialBriefId={resolvedParams.briefId}
    />
  );
}
