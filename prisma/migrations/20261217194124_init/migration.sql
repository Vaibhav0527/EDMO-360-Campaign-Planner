-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('MARKETING', 'ADMISSIONS');

-- CreateEnum
CREATE TYPE "WorkflowState" AS ENUM ('BRIEF_DRAFT', 'RECOMMENDATIONS_READY', 'PLAN_APPROVED', 'DRAFTS_IN_REVIEW', 'READY_TO_LAUNCH', 'LAUNCHED');

-- CreateEnum
CREATE TYPE "CampaignChannel" AS ENUM ('META', 'LINKEDIN', 'GOOGLE_SEARCH', 'RETARGETING', 'ORGANIC', 'EMAIL');

-- CreateEnum
CREATE TYPE "PlanStatus" AS ENUM ('DRAFT', 'APPROVED');

-- CreateEnum
CREATE TYPE "AssetType" AS ENUM ('AD_COPY', 'LANDING_PAGE', 'REGISTRATION_FORM');

-- CreateEnum
CREATE TYPE "AssetStatus" AS ENUM ('DRAFT', 'APPROVED', 'BLOCKED');

-- CreateEnum
CREATE TYPE "GeneratorProviderType" AS ENUM ('TEMPLATE', 'LLM');

-- CreateEnum
CREATE TYPE "ApprovalEntityType" AS ENUM ('PLAN', 'ASSET', 'LAUNCH');

-- CreateEnum
CREATE TYPE "ApprovalAction" AS ENUM ('APPROVE', 'REJECT', 'REVOKE');

-- CreateEnum
CREATE TYPE "LaunchStatus" AS ENUM ('SIMULATED_LIVE');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "title" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventBrief" (
    "id" TEXT NOT NULL,
    "institution" TEXT NOT NULL DEFAULT 'Connected University',
    "eventType" TEXT NOT NULL,
    "program" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "dateTime" TIMESTAMP(3) NOT NULL,
    "audience" TEXT NOT NULL,
    "registrationGoal" INTEGER NOT NULL,
    "paidBudget" INTEGER NOT NULL,
    "workflowState" "WorkflowState" NOT NULL DEFAULT 'BRIEF_DRAFT',
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventBrief_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignRecommendation" (
    "id" TEXT NOT NULL,
    "briefId" TEXT NOT NULL,
    "channel" "CampaignChannel" NOT NULL,
    "audience" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "recommendedBudget" INTEGER NOT NULL,
    "editedBudget" INTEGER NOT NULL,
    "costPerRegistration" DECIMAL(10,2) NOT NULL,
    "estimatedRegistrations" INTEGER NOT NULL,
    "isSelected" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignPlan" (
    "id" TEXT NOT NULL,
    "briefId" TEXT NOT NULL,
    "status" "PlanStatus" NOT NULL DEFAULT 'DRAFT',
    "totalSelectedBudget" INTEGER NOT NULL DEFAULT 0,
    "totalEstimatedRegistrations" INTEGER NOT NULL DEFAULT 0,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignPlanSelection" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "recommendationId" TEXT NOT NULL,
    "channel" "CampaignChannel" NOT NULL,
    "allocatedBudget" INTEGER NOT NULL,
    "estimatedRegistrations" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignPlanSelection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignAsset" (
    "id" TEXT NOT NULL,
    "briefId" TEXT NOT NULL,
    "assetType" "AssetType" NOT NULL,
    "channel" "CampaignChannel",
    "title" TEXT NOT NULL,
    "status" "AssetStatus" NOT NULL DEFAULT 'DRAFT',
    "currentVersionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssetVersion" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "content" JSONB NOT NULL,
    "generatorProvider" "GeneratorProviderType" NOT NULL DEFAULT 'TEMPLATE',
    "compliancePassed" BOOLEAN NOT NULL DEFAULT false,
    "complianceErrors" JSONB NOT NULL DEFAULT '[]',
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssetVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalRecord" (
    "id" TEXT NOT NULL,
    "entityType" "ApprovalEntityType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "action" "ApprovalAction" NOT NULL,
    "reason" TEXT,
    "approvedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApprovalRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaunchRecord" (
    "id" TEXT NOT NULL,
    "briefId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "launchedById" TEXT NOT NULL,
    "status" "LaunchStatus" NOT NULL DEFAULT 'SIMULATED_LIVE',
    "summary" JSONB NOT NULL,
    "launchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LaunchRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "briefId" TEXT,
    "userId" TEXT NOT NULL,
    "userEmail" TEXT NOT NULL,
    "userRole" "UserRole" NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "details" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "EventBrief_workflowState_idx" ON "EventBrief"("workflowState");

-- CreateIndex
CREATE INDEX "EventBrief_createdById_idx" ON "EventBrief"("createdById");

-- CreateIndex
CREATE INDEX "CampaignRecommendation_briefId_idx" ON "CampaignRecommendation"("briefId");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignRecommendation_briefId_channel_key" ON "CampaignRecommendation"("briefId", "channel");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignPlan_briefId_key" ON "CampaignPlan"("briefId");

-- CreateIndex
CREATE INDEX "CampaignPlan_status_idx" ON "CampaignPlan"("status");

-- CreateIndex
CREATE INDEX "CampaignPlanSelection_planId_idx" ON "CampaignPlanSelection"("planId");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignPlanSelection_planId_recommendationId_key" ON "CampaignPlanSelection"("planId", "recommendationId");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignAsset_currentVersionId_key" ON "CampaignAsset"("currentVersionId");

-- CreateIndex
CREATE INDEX "CampaignAsset_briefId_status_idx" ON "CampaignAsset"("briefId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignAsset_briefId_assetType_channel_key" ON "CampaignAsset"("briefId", "assetType", "channel");

-- CreateIndex
CREATE INDEX "AssetVersion_assetId_idx" ON "AssetVersion"("assetId");

-- CreateIndex
CREATE UNIQUE INDEX "AssetVersion_assetId_versionNumber_key" ON "AssetVersion"("assetId", "versionNumber");

-- CreateIndex
CREATE INDEX "ApprovalRecord_entityType_entityId_idx" ON "ApprovalRecord"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "ApprovalRecord_approvedById_idx" ON "ApprovalRecord"("approvedById");

-- CreateIndex
CREATE UNIQUE INDEX "LaunchRecord_briefId_key" ON "LaunchRecord"("briefId");

-- CreateIndex
CREATE UNIQUE INDEX "LaunchRecord_planId_key" ON "LaunchRecord"("planId");

-- CreateIndex
CREATE INDEX "LaunchRecord_launchedById_idx" ON "LaunchRecord"("launchedById");

-- CreateIndex
CREATE INDEX "AuditLog_briefId_createdAt_idx" ON "AuditLog"("briefId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- AddForeignKey
ALTER TABLE "EventBrief" ADD CONSTRAINT "EventBrief_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignRecommendation" ADD CONSTRAINT "CampaignRecommendation_briefId_fkey" FOREIGN KEY ("briefId") REFERENCES "EventBrief"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignPlan" ADD CONSTRAINT "CampaignPlan_briefId_fkey" FOREIGN KEY ("briefId") REFERENCES "EventBrief"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignPlan" ADD CONSTRAINT "CampaignPlan_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignPlanSelection" ADD CONSTRAINT "CampaignPlanSelection_planId_fkey" FOREIGN KEY ("planId") REFERENCES "CampaignPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignPlanSelection" ADD CONSTRAINT "CampaignPlanSelection_recommendationId_fkey" FOREIGN KEY ("recommendationId") REFERENCES "CampaignRecommendation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignAsset" ADD CONSTRAINT "CampaignAsset_briefId_fkey" FOREIGN KEY ("briefId") REFERENCES "EventBrief"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignAsset" ADD CONSTRAINT "CampaignAsset_currentVersionId_fkey" FOREIGN KEY ("currentVersionId") REFERENCES "AssetVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetVersion" ADD CONSTRAINT "AssetVersion_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "CampaignAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetVersion" ADD CONSTRAINT "AssetVersion_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalRecord" ADD CONSTRAINT "ApprovalRecord_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaunchRecord" ADD CONSTRAINT "LaunchRecord_briefId_fkey" FOREIGN KEY ("briefId") REFERENCES "EventBrief"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaunchRecord" ADD CONSTRAINT "LaunchRecord_planId_fkey" FOREIGN KEY ("planId") REFERENCES "CampaignPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaunchRecord" ADD CONSTRAINT "LaunchRecord_launchedById_fkey" FOREIGN KEY ("launchedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_briefId_fkey" FOREIGN KEY ("briefId") REFERENCES "EventBrief"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
