import { isDemoTestBrief } from "@/lib/demo-briefs";
import { editHistory, withEditOrigins } from "@/lib/asset-origin";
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
      auditLogs: editHistory,
      plan: true,
      launchRecord: true,
      recommendations: {
        orderBy: { channel: "asc" },
      },
      assets: {
        where: { currentVersionId: { not: null } },
        orderBy: [{ assetType: "asc" }, { channel: "asc" }],
        include: {
          currentVersion: true,
          versions: {
            orderBy: { versionNumber: "desc" },
          },
        },
      },
    },
  });

  const serialized: PlannerBriefSummary[] = briefs.map(withEditOrigins).map((b) => ({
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
    assets: b.assets.map((a) => ({
      id: a.id,
      assetType: a.assetType,
      channel: a.channel,
      title: a.title,
      status: a.status,
      currentVersion: a.currentVersion
        ? {
            id: a.currentVersion.id,
            versionNumber: a.currentVersion.versionNumber,
            content: a.currentVersion.content,
            generatorProvider: a.currentVersion.generatorProvider,
            manuallyEdited: a.currentVersion.manuallyEdited,
            createdAt: a.currentVersion.createdAt.toISOString(),
          }
        : null,
      versions: a.versions.map((v) => ({
        id: v.id,
        versionNumber: v.versionNumber,
        content: v.content,
        generatorProvider: v.generatorProvider,
        manuallyEdited: v.manuallyEdited,
        createdAt: v.createdAt.toISOString(),
      })),
    })),
    launchRecord: b.launchRecord
      ? {
          id: b.launchRecord.id,
          status: b.launchRecord.status,
          launchedAt: b.launchRecord.launchedAt.toISOString(),
          summary: b.launchRecord.summary as Record<string, unknown>,
        }
      : null,
  }));

  return (
    <PlannerWorkspace
      initialBriefs={serialized.sort((a, b) => Number(isDemoTestBrief(a.title)) - Number(isDemoTestBrief(b.title)))}
      initialBriefId={resolvedParams.briefId}
    />
  );
}
