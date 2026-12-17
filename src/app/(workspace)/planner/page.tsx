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
      plan: true,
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
    timezone: b.timezone,
    audience: b.audience,
    registrationGoal: b.registrationGoal,
    paidBudget: b.paidBudget,
    workflowState: b.workflowState,
    plan: b.plan
      ? {
          id: b.plan.id,
          status: b.plan.status,
          totalSelectedBudget: b.plan.totalSelectedBudget,
          totalEstimatedRegistrations: b.plan.totalEstimatedRegistrations,
          approvedAt: b.plan.approvedAt ? b.plan.approvedAt.toISOString() : null,
        }
      : null,
    recommendations: b.recommendations.map((r) => ({
      id: r.id,
      channel: r.channel,
      audience: r.audience,
      reason: r.reason,
      recommendedBudget: r.recommendedBudget,
      editedBudget: r.editedBudget,
      costPerRegistration: r.costPerRegistration.toString(),
      estimatedRegistrations: r.estimatedRegistrations,
      isSelected: r.isSelected,
    })),
  }));

  return (
    <PlannerWorkspace
      initialBriefs={serialized}
      initialBriefId={resolvedParams.briefId}
    />
  );
}
