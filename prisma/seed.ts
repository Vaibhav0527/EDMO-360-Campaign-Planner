import {
  CampaignChannel,
  PrismaClient,
  UserRole,
  WorkflowState,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const marketingPasswordHash = await bcrypt.hash("Marketing@2026!", 10);
  const admissionsPasswordHash = await bcrypt.hash("Admissions@2026!", 10);

  const marketingUser = await prisma.user.upsert({
    where: { email: "maya.chen@connected.example.edu" },
    update: {
      name: "Maya Chen",
      passwordHash: marketingPasswordHash,
      role: UserRole.MARKETING,
      title: "Director of Enrollment Marketing",
    },
    create: {
      email: "maya.chen@connected.example.edu",
      name: "Maya Chen",
      passwordHash: marketingPasswordHash,
      role: UserRole.MARKETING,
      title: "Director of Enrollment Marketing",
    },
  });

  await prisma.user.upsert({
    where: { email: "alex.rivera@connected.example.edu" },
    update: {
      name: "Alex Rivera",
      passwordHash: admissionsPasswordHash,
      role: UserRole.ADMISSIONS,
      title: "Senior Admissions Advisor",
    },
    create: {
      email: "alex.rivera@connected.example.edu",
      name: "Alex Rivera",
      passwordHash: admissionsPasswordHash,
      role: UserRole.ADMISSIONS,
      title: "Senior Admissions Advisor",
    },
  });

  const existingBrief = await prisma.eventBrief.findFirst({
    where: { title: "Online MBA Spring Information Webinar" },
  });

  if (!existingBrief) {
    const brief = await prisma.eventBrief.create({
      data: {
        institution: "Connected University",
        eventType: "Webinar",
        program: "Online MBA",
        title: "Online MBA Spring Information Webinar",
        dateTime: new Date("2027-01-14T18:00:00.000Z"),
        timezone: "America/New_York",
        audience:
          "Working professionals with 3-8 years of experience exploring flexible graduate business degrees",
        registrationGoal: 120,
        paidBudget: 4000,
        workflowState: WorkflowState.RECOMMENDATIONS_READY,
        createdById: marketingUser.id,
        recommendations: {
          create: [
            {
              channel: CampaignChannel.LINKEDIN,
              audience: "Mid-career managers and analysts in North America",
              reason:
                "High intent among working professionals seeking part-time MBA credentials.",
              recommendedBudget: 1600,
              editedBudget: 1600,
              costPerRegistration: 32.0,
              estimatedRegistrations: 50,
              isSelected: true,
            },
            {
              channel: CampaignChannel.GOOGLE_SEARCH,
              audience: "Active searchers for accredited online MBA webinars",
              reason:
                "Captures bottom-of-funnel prospective students comparing program formats.",
              recommendedBudget: 1200,
              editedBudget: 1200,
              costPerRegistration: 30.0,
              estimatedRegistrations: 40,
              isSelected: true,
            },
            {
              channel: CampaignChannel.META,
              audience: "Lookalike audience of recent graduate inquiry leads",
              reason:
                "Cost-effective reach to build top-of-funnel webinar awareness.",
              recommendedBudget: 800,
              editedBudget: 800,
              costPerRegistration: 25.0,
              estimatedRegistrations: 32,
              isSelected: false,
            },
            {
              channel: CampaignChannel.RETARGETING,
              audience: "Recent Connected University MBA page visitors (30d)",
              reason:
                "Re-engages high-intent visitors who have not yet registered.",
              recommendedBudget: 400,
              editedBudget: 400,
              costPerRegistration: 16.0,
              estimatedRegistrations: 25,
              isSelected: false,
            },
            {
              channel: CampaignChannel.EMAIL,
              audience: "Existing prospective student nurture list",
              reason:
                "Zero media spend channel to convert warm inquiries into registrants.",
              recommendedBudget: 0,
              editedBudget: 0,
              costPerRegistration: 0.0,
              estimatedRegistrations: 0,
              isSelected: true,
            },
          ],
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        briefId: brief.id,
        userId: marketingUser.id,
        userEmail: marketingUser.email,
        userRole: marketingUser.role,
        action: "SEED_BRIEF_CREATED",
        entityType: "EventBrief",
        entityId: brief.id,
        details: {
          title: brief.title,
          program: brief.program,
          paidBudget: brief.paidBudget,
          registrationGoal: brief.registrationGoal,
        },
      },
    });
  }

  console.log("Seed completed for Connected University (EDMO 360).");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
