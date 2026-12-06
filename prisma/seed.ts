import { PrismaClient, AgencyRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient({
  datasourceUrl: process.env.NETLIFY_DB_URL ?? process.env.DATABASE_URL,
});

async function main() {
  const passwordHash = await bcrypt.hash("CenvoraDemo@2026", 10);

  // 1. Agency: Apex Digital (INR default)
  const agency = await prisma.agency.upsert({
    where: { slug: "apex-digital" },
    update: {},
    create: {
      name: "Apex Digital",
      slug: "apex-digital",
      defaultCurrency: "INR",
      website: "https://apexdigital.in",
    },
  });

  // 2. Agency Users
  const owner = await prisma.user.upsert({
    where: { email: "owner@apexdigital.in" },
    update: {},
    create: {
      name: "Aarav Mehta",
      email: "owner@apexdigital.in",
      passwordHash,
      emailVerified: new Date(),
    },
  });

  const pm = await prisma.user.upsert({
    where: { email: "pm@apexdigital.in" },
    update: {},
    create: {
      name: "Priya Nair",
      email: "pm@apexdigital.in",
      passwordHash,
      emailVerified: new Date(),
    },
  });

  const member = await prisma.user.upsert({
    where: { email: "dev@apexdigital.in" },
    update: {},
    create: {
      name: "Rohan Verma",
      email: "dev@apexdigital.in",
      passwordHash,
      emailVerified: new Date(),
    },
  });

  const finance = await prisma.user.upsert({
    where: { email: "finance@apexdigital.in" },
    update: {},
    create: {
      name: "Sneha Kulkarni",
      email: "finance@apexdigital.in",
      passwordHash,
      emailVerified: new Date(),
    },
  });

  const memberships: Array<{ userId: string; roles: AgencyRole[] }> = [
    { userId: owner.id, roles: [AgencyRole.OWNER, AgencyRole.ADMIN] },
    { userId: pm.id, roles: [AgencyRole.PROJECT_MANAGER] },
    { userId: member.id, roles: [AgencyRole.TEAM_MEMBER] },
    { userId: finance.id, roles: [AgencyRole.FINANCE] },
  ];

  for (const m of memberships) {
    await prisma.agencyMembership.upsert({
      where: {
        agencyId_userId: {
          agencyId: agency.id,
          userId: m.userId,
        },
      },
      update: { roles: m.roles, isActive: true },
      create: {
        agencyId: agency.id,
        userId: m.userId,
        roles: m.roles,
        isActive: true,
      },
    });
  }

  // 3. Clients & Client Portal Users
  const clientUser1 = await prisma.user.upsert({
    where: { email: "ananya@kaveriroasters.in" },
    update: {},
    create: {
      name: "Ananya Rao",
      email: "ananya@kaveriroasters.in",
      passwordHash,
      emailVerified: new Date(),
    },
  });

  const clientUser2 = await prisma.user.upsert({
    where: { email: "vikram@zenithlogistics.in" },
    update: {},
    create: {
      name: "Vikram Desai",
      email: "vikram@zenithlogistics.in",
      passwordHash,
      emailVerified: new Date(),
    },
  });

  let client1 = await prisma.client.findFirst({
    where: { agencyId: agency.id, email: "ananya@kaveriroasters.in" },
  });
  if (!client1) {
    client1 = await prisma.client.create({
      data: {
        agencyId: agency.id,
        name: "Ananya Rao",
        companyName: "Kaveri Roasters",
        email: "ananya@kaveriroasters.in",
        phone: "+91 98450 11223",
        status: "ACTIVE",
        notes: "D2C specialty coffee brand launching subscription storefront.",
      },
    });
  }

  let client2 = await prisma.client.findFirst({
    where: { agencyId: agency.id, email: "vikram@zenithlogistics.in" },
  });
  if (!client2) {
    client2 = await prisma.client.create({
      data: {
        agencyId: agency.id,
        name: "Vikram Desai",
        companyName: "Zenith Logistics",
        email: "vikram@zenithlogistics.in",
        phone: "+91 98201 44556",
        status: "ACTIVE",
        notes: "B2B fleet & warehouse portal modernization.",
      },
    });
  }

  let contact1 = await prisma.clientContact.findFirst({
    where: { agencyId: agency.id, clientId: client1.id, email: client1.email },
  });
  if (!contact1) {
    contact1 = await prisma.clientContact.create({
      data: {
        agencyId: agency.id,
        clientId: client1.id,
        userId: clientUser1.id,
        name: "Ananya Rao",
        email: "ananya@kaveriroasters.in",
        phone: "+91 98450 11223",
        roleTitle: "Founder",
        isPrimary: true,
      },
    });
  }

  let contact2 = await prisma.clientContact.findFirst({
    where: { agencyId: agency.id, clientId: client2.id, email: client2.email },
  });
  if (!contact2) {
    contact2 = await prisma.clientContact.create({
      data: {
        agencyId: agency.id,
        clientId: client2.id,
        userId: clientUser2.id,
        name: "Vikram Desai",
        email: "vikram@zenithlogistics.in",
        phone: "+91 98201 44556",
        roleTitle: "VP Operations",
        isPrimary: true,
      },
    });
  }

  // 4. Projects
  let project1 = await prisma.project.findFirst({
    where: { agencyId: agency.id, name: "Kaveri Storefront & Subscription Revamp" },
  });
  if (!project1) {
    project1 = await prisma.project.create({
      data: {
        agencyId: agency.id,
        clientId: client1.id,
        name: "Kaveri Storefront & Subscription Revamp",
        description: "End-to-end storefront redesign, Razorpay recurring billing, and roast-schedule UX.",
        internalStatus: "IN_PROGRESS",
        clientVisibleStatus: "ON_TRACK",
        clientStatusSummary: "Homepage and product detail wireframes approved; checkout flow in build.",
        startDate: new Date("2026-11-01T00:00:00Z"),
        targetDate: new Date("2027-01-15T00:00:00Z"),
        budgetMinor: 45000000, // ₹4,50,000.00
        currency: "INR",
      },
    });
  }

  let project2 = await prisma.project.findFirst({
    where: { agencyId: agency.id, name: "Zenith Fleet Dispatch Portal" },
  });
  if (!project2) {
    project2 = await prisma.project.create({
      data: {
        agencyId: agency.id,
        clientId: client2.id,
        name: "Zenith Fleet Dispatch Portal",
        description: "Real-time consignment tracking and automated POD upload workflow.",
        internalStatus: "IN_REVIEW",
        clientVisibleStatus: "NEEDS_INPUT",
        clientStatusSummary: "Awaiting sign-off on dispatch manifest export format.",
        startDate: new Date("2026-10-15T00:00:00Z"),
        targetDate: new Date("2026-12-30T00:00:00Z"),
        budgetMinor: 68000000, // ₹6,80,000.00
        currency: "INR",
      },
    });
  }

  // 5. Milestones & Tasks
  const existingMilestones = await prisma.milestone.count({
    where: { agencyId: agency.id, projectId: project1.id },
  });
  if (existingMilestones === 0) {
    const m1 = await prisma.milestone.create({
      data: {
        agencyId: agency.id,
        projectId: project1.id,
        title: "UX Architecture & Design System",
        description: "Wireframes, typography, and component tokens.",
        status: "COMPLETED",
        dueDate: new Date("2026-11-20T00:00:00Z"),
        orderIndex: 1,
      },
    });

    const m2 = await prisma.milestone.create({
      data: {
        agencyId: agency.id,
        projectId: project1.id,
        title: "Subscription Checkout & Portal",
        description: "Cart, recurring cadence selector, and customer account area.",
        status: "IN_PROGRESS",
        dueDate: new Date("2026-12-20T00:00:00Z"),
        orderIndex: 2,
      },
    });

    await prisma.task.createMany({
      data: [
        {
          agencyId: agency.id,
          projectId: project1.id,
          milestoneId: m1.id,
          title: "Finalize mobile product card spacing",
          status: "DONE",
          priority: "MEDIUM",
          assigneeId: member.id,
          isClientVisible: true,
        },
        {
          agencyId: agency.id,
          projectId: project1.id,
          milestoneId: m2.id,
          title: "Integrate Razorpay subscription webhook handler",
          status: "IN_PROGRESS",
          priority: "HIGH",
          assigneeId: member.id,
          dueDate: new Date("2026-12-14T00:00:00Z"),
          isClientVisible: true,
        },
        {
          agencyId: agency.id,
          projectId: project1.id,
          milestoneId: m2.id,
          title: "Internal QA checklist for edge-case coupons",
          status: "TODO",
          priority: "MEDIUM",
          assigneeId: pm.id,
          isClientVisible: false,
        },
      ],
    });
  }

  // 6. Client Requests & Comments
  const existingRequests = await prisma.clientRequest.count({
    where: { agencyId: agency.id, projectId: project1.id },
  });
  if (existingRequests === 0) {
    const req1 = await prisma.clientRequest.create({
      data: {
        agencyId: agency.id,
        projectId: project1.id,
        clientId: client1.id,
        createdById: clientUser1.id,
        title: "Add grind-size selector on subscription PDP",
        description: "Customers should choose Whole Bean, French Press, or Pour Over before checkout.",
        classification: "IN_SCOPE",
        status: "APPROVED",
        reviewedById: pm.id,
        reviewedAt: new Date(),
      },
    });

    await prisma.requestComment.createMany({
      data: [
        {
          agencyId: agency.id,
          requestId: req1.id,
          authorId: pm.id,
          body: "Confirmed — this fits cleanly inside our variant selector component.",
          isInternal: false,
        },
        {
          agencyId: agency.id,
          requestId: req1.id,
          authorId: member.id,
          body: "Internal note: reuse existing attribute enum in storefront schema.",
          isInternal: true,
        },
      ],
    });

    await prisma.clientRequest.create({
      data: {
        agencyId: agency.id,
        projectId: project1.id,
        clientId: client1.id,
        createdById: clientUser1.id,
        title: "Custom WhatsApp order-status bot integration",
        description: "Send automated roast & dispatch updates via WhatsApp Business API.",
        classification: "PRICING_REQUIRED",
        status: "UNDER_REVIEW",
        estimatedMinor: 3500000, // ₹35,000.00
        currency: "INR",
        reviewedById: pm.id,
        reviewedAt: new Date(),
      },
    });
  }

  // 7. Deliverable, Version & Approval
  const existingDeliverables = await prisma.deliverable.count({
    where: { agencyId: agency.id, projectId: project1.id },
  });
  if (existingDeliverables === 0) {
    const deliv = await prisma.deliverable.create({
      data: {
        agencyId: agency.id,
        projectId: project1.id,
        title: "Storefront Homepage & PDP UI Kit",
        description: "Interactive Figma export and responsive component specs.",
        status: "APPROVED",
        currentVersionNumber: 1,
      },
    });

    const ver = await prisma.deliverableVersion.create({
      data: {
        agencyId: agency.id,
        deliverableId: deliv.id,
        versionNumber: 1,
        fileKey: "seed/kaveri-ui-kit-v1.pdf",
        fileName: "kaveri-ui-kit-v1.pdf",
        fileSize: 2457600,
        mimeType: "application/pdf",
        notes: "Initial design handoff for client sign-off.",
        uploadedById: pm.id,
      },
    });

    await prisma.deliverableApproval.create({
      data: {
        agencyId: agency.id,
        deliverableId: deliv.id,
        versionId: ver.id,
        decidedById: clientUser1.id,
        status: "APPROVED",
        feedback: "Looks crisp and matches our packaging palette.",
      },
    });
  }

  // 8. Processed Meeting (with Consent, Recording, Transcript, Summary, Action Items)
  const existingMeeting = await prisma.meeting.findUnique({
    where: { channelName: "apex-kaveri-sprint-sync-01" },
  });
  if (!existingMeeting) {
    const meeting = await prisma.meeting.create({
      data: {
        agencyId: agency.id,
        projectId: project1.id,
        title: "Kaveri Sprint 2 Alignment & Checkout Review",
        description: "Weekly sync on subscription cadence and WhatsApp notification scope.",
        channelName: "apex-kaveri-sprint-sync-01",
        status: "PROCESSED",
        scheduledAt: new Date("2026-12-03T10:00:00Z"),
        startedAt: new Date("2026-12-03T10:02:00Z"),
        endedAt: new Date("2026-12-03T10:34:00Z"),
        createdById: pm.id,
      },
    });

    await prisma.meetingParticipant.createMany({
      data: [
        {
          agencyId: agency.id,
          meetingId: meeting.id,
          userId: pm.id,
          displayName: "Priya Nair",
          email: "pm@apexdigital.in",
          role: "HOST",
          consentStatus: "GRANTED",
          consentedAt: new Date("2026-12-03T10:01:00Z"),
          joinedAt: new Date("2026-12-03T10:02:00Z"),
          leftAt: new Date("2026-12-03T10:34:00Z"),
        },
        {
          agencyId: agency.id,
          meetingId: meeting.id,
          userId: clientUser1.id,
          displayName: "Ananya Rao",
          email: "ananya@kaveriroasters.in",
          role: "CLIENT",
          consentStatus: "GRANTED",
          consentedAt: new Date("2026-12-03T10:01:30Z"),
          joinedAt: new Date("2026-12-03T10:02:10Z"),
          leftAt: new Date("2026-12-03T10:34:00Z"),
        },
      ],
    });

    await prisma.meetingRecording.create({
      data: {
        agencyId: agency.id,
        meetingId: meeting.id,
        resourceId: "sim-resource-01",
        sid: "sim-sid-01",
        status: "UPLOADED",
        fileKey: "seed/meetings/apex-kaveri-sprint-sync-01.mp4",
        durationSec: 1920,
        mimeType: "video/mp4",
      },
    });

    await prisma.meetingTranscript.create({
      data: {
        agencyId: agency.id,
        meetingId: meeting.id,
        language: "en",
        fullText:
          "Priya: Let's review the subscription checkout cadence. Ananya: Weekly and bi-weekly frequencies are essential, and we'd like a WhatsApp order-status bot quote as a separate add-on.",
        segments: [
          { speaker: "Priya Nair", startSec: 0, endSec: 14, text: "Let's review the subscription checkout cadence." },
          {
            speaker: "Ananya Rao",
            startSec: 15,
            endSec: 36,
            text: "Weekly and bi-weekly frequencies are essential, and we'd like a WhatsApp order-status bot quote as a separate add-on.",
          },
        ],
        modelUsed: "gemini-2.5-flash",
      },
    });

    await prisma.meetingSummary.create({
      data: {
        agencyId: agency.id,
        meetingId: meeting.id,
        executiveSummary:
          "Confirmed weekly and bi-weekly subscription frequencies for launch. Scoped WhatsApp order-status automation as an additional priced item.",
        keyDecisions: [
          "Launch with weekly and bi-weekly roast cadences",
          "Treat WhatsApp Business API integration as a separate change request",
        ],
        risks: ["WhatsApp Business template approval may take 5-7 business days if approved"],
        clientVisibleSummary:
          "We aligned on weekly and bi-weekly subscription frequencies for launch and logged the WhatsApp order-status integration for a separate estimate.",
        isPublishedToClient: true,
      },
    });

    await prisma.meetingActionItem.createMany({
      data: [
        {
          agencyId: agency.id,
          meetingId: meeting.id,
          title: "Prepare estimate for WhatsApp Business API notifications",
          assigneeName: "Priya Nair",
          assigneeId: pm.id,
          dueDate: new Date("2026-12-08T00:00:00Z"),
          status: "OPEN",
        },
        {
          agencyId: agency.id,
          meetingId: meeting.id,
          title: "Test Razorpay bi-weekly mandate flow in staging",
          assigneeName: "Rohan Verma",
          assigneeId: member.id,
          dueDate: new Date("2026-12-10T00:00:00Z"),
          status: "IN_PROGRESS",
        },
      ],
    });
  }

  // 9. Communication Log
  const existingComms = await prisma.communicationLog.count({
    where: { agencyId: agency.id, projectId: project1.id },
  });
  if (existingComms === 0) {
    await prisma.communicationLog.create({
      data: {
        agencyId: agency.id,
        projectId: project1.id,
        clientId: client1.id,
        channel: "WHATSAPP",
        direction: "INBOUND",
        summary: "Ananya shared updated roast-date copy for the checkout banner.",
        rawText: "Hey Priya, please use 'Roasted every Tuesday & Friday' on the checkout banner.",
        isReviewed: true,
        reviewedById: pm.id,
        reviewedAt: new Date(),
        loggedById: pm.id,
      },
    });
  }

  // 10. Invoices (INR, amountMinor) & InvoicePayments
  const inv1 = await prisma.invoice.upsert({
    where: {
      agencyId_invoiceNumber: {
        agencyId: agency.id,
        invoiceNumber: "INV-2026-001",
      },
    },
    update: {},
    create: {
      agencyId: agency.id,
      projectId: project1.id,
      clientId: client1.id,
      invoiceNumber: "INV-2026-001",
      status: "PAID",
      currency: "INR",
      amountMinor: 15000000, // ₹1,50,000.00
      taxMinor: 2700000, // 18% GST ₹27,000.00
      totalMinor: 17700000, // ₹1,77,000.00
      issueDate: new Date("2026-11-05T00:00:00Z"),
      dueDate: new Date("2026-11-20T00:00:00Z"),
      paidAt: new Date("2026-11-18T00:00:00Z"),
      lineItems: [
        { description: "Milestone 1: UX Architecture & Design System", quantity: 1, unitMinor: 15000000 },
      ],
      notes: "Paid via NEFT.",
    },
  });

  const existingPayments = await prisma.invoicePayment.count({
    where: { agencyId: agency.id, invoiceId: inv1.id },
  });
  if (existingPayments === 0) {
    await prisma.invoicePayment.create({
      data: {
        agencyId: agency.id,
        invoiceId: inv1.id,
        amountMinor: 17700000,
        currency: "INR",
        paidAt: new Date("2026-11-18T00:00:00Z"),
        method: "NEFT",
        reference: "NEFT-HDFC-20261118-8841",
        notes: "Full settlement for Milestone 1 invoice.",
        recordedById: finance.id,
      },
    });
  }

  await prisma.invoice.upsert({
    where: {
      agencyId_invoiceNumber: {
        agencyId: agency.id,
        invoiceNumber: "INV-2026-002",
      },
    },
    update: {},
    create: {
      agencyId: agency.id,
      projectId: project2.id,
      clientId: client2.id,
      invoiceNumber: "INV-2026-002",
      status: "SENT",
      currency: "INR",
      amountMinor: 25000000, // ₹2,50,000.00
      taxMinor: 4500000, // 18% GST ₹45,000.00
      totalMinor: 29500000, // ₹2,95,000.00
      issueDate: new Date("2026-12-01T00:00:00Z"),
      dueDate: new Date("2026-12-16T00:00:00Z"),
      lineItems: [
        { description: "Fleet Dispatch Portal — Phase 1 Delivery", quantity: 1, unitMinor: 25000000 },
      ],
    },
  });

  // 11. Activity Events & Notifications
  const existingEvents = await prisma.activityEvent.count({
    where: { agencyId: agency.id },
  });
  if (existingEvents === 0) {
    await prisma.activityEvent.createMany({
      data: [
        {
          agencyId: agency.id,
          projectId: project1.id,
          entityType: "Deliverable",
          entityId: "seed-deliverable-1",
          eventType: "DELIVERABLE_APPROVED",
          actorId: clientUser1.id,
          metadata: { title: "Storefront Homepage & PDP UI Kit", version: 1 },
          isClientVisible: true,
        },
        {
          agencyId: agency.id,
          projectId: project1.id,
          entityType: "Meeting",
          entityId: "seed-meeting-1",
          eventType: "MEETING_PROCESSED",
          actorId: pm.id,
          metadata: { title: "Kaveri Sprint 2 Alignment & Checkout Review" },
          isClientVisible: true,
        },
      ],
    });
  }

  const existingNotifs = await prisma.notification.count({
    where: { agencyId: agency.id },
  });
  if (existingNotifs === 0) {
    await prisma.notification.create({
      data: {
        agencyId: agency.id,
        userId: pm.id,
        title: "New Client Request Requires Pricing",
        body: "Ananya Rao submitted 'Custom WhatsApp order-status bot integration'.",
        linkUrl: `/projects/${project1.id}`,
      },
    });
  }

  // 12. Change Order
  const existingChangeOrders = await prisma.changeOrder.count({
    where: { agencyId: agency.id, projectId: project1.id },
  });
  if (existingChangeOrders === 0) {
    const whatsappRequest = await prisma.clientRequest.findFirst({
      where: {
        agencyId: agency.id,
        projectId: project1.id,
        title: "Custom WhatsApp order-status bot integration",
      },
    });

    await prisma.changeOrder.create({
      data: {
        agencyId: agency.id,
        clientId: client1.id,
        projectId: project1.id,
        clientRequestId: whatsappRequest?.id,
        title: "WhatsApp Order-Status Bot Integration",
        description:
          "Build automated roast & dispatch status notifications via WhatsApp Business API with template webhook triggers.",
        reason: "Requested during Sprint 2 alignment call; outside original storefront & Razorpay scope.",
        additionalDeliverables:
          "WhatsApp Business API webhook integration, 3 approved notification templates, and order-status opt-in toggle.",
        proposedPriceMinor: 3500000, // ₹35,000.00
        currency: "INR",
        deliveryImpact: "Adds 5 business days to final UAT handoff.",
        additionalDurationDays: 5,
        revisionAllowance: 2,
        preparedById: pm.id,
        status: "PENDING_CLIENT_APPROVAL",
        submittedAt: new Date("2026-12-04T11:00:00Z"),
      },
    });
  }

  // 13. Client Input Request
  const existingInputRequests = await prisma.clientInputRequest.count({
    where: { agencyId: agency.id, projectId: project2.id },
  });
  if (existingInputRequests === 0) {
    await prisma.clientInputRequest.create({
      data: {
        agencyId: agency.id,
        clientId: client2.id,
        projectId: project2.id,
        title: "Confirm Dispatch Manifest CSV/PDF Export Columns",
        description:
          "We need sign-off on the column order and GST/LR number fields for the automated dispatch manifest export.",
        requiredInfo: "Approved column list and sample signed manifest PDF from operations team.",
        assignedContactId: contact2.id,
        dueAt: new Date("2026-12-10T18:00:00Z"),
        status: "PENDING",
        requestedById: pm.id,
      },
    });
  }

  // 14. Decision Record
  const existingDecisions = await prisma.decisionRecord.count({
    where: { agencyId: agency.id, projectId: project1.id },
  });
  if (existingDecisions === 0) {
    await prisma.decisionRecord.create({
      data: {
        agencyId: agency.id,
        clientId: client1.id,
        projectId: project1.id,
        title: "Launch with Weekly & Bi-Weekly Subscription Cadences",
        description:
          "Confirmed that Phase 1 subscription checkout will support weekly and bi-weekly roast schedules; monthly cadence deferred to Phase 2.",
        relatedEntityType: "Project",
        relatedEntityId: project1.id,
        decisionDate: new Date("2026-12-03T10:30:00Z"),
        recordedById: pm.id,
        confirmationStatus: "CONFIRMED",
        supportingEvidence: "Agreed in Sprint 2 Alignment & Checkout Review meeting (apex-kaveri-sprint-sync-01).",
      },
    });
  }

  // 15. Project Onboarding Checklists
  const onboarding1 = await prisma.projectOnboarding.upsert({
    where: { projectId: project1.id },
    update: {},
    create: {
      agencyId: agency.id,
      projectId: project1.id,
      agreedScope: "Storefront redesign, Razorpay recurring subscription billing, and roast-schedule UX.",
      deliverablesSummary: "Figma UI Kit, responsive storefront, Razorpay mandate integration, QA sign-off.",
      pricingSummary: "₹4,50,000 + 18% GST across 3 milestones.",
      paymentTerms: "40% advance, 30% on design sign-off, 30% on launch.",
      assumptions: "Client provides product photography and Razorpay live credentials.",
      exclusions: "Custom ERP sync and WhatsApp Business API bot (handled via Change Order).",
      primaryContactId: contact1.id,
      authorizedApproverId: contact1.id,
      communicationPrefs: "Weekly Thursday sync + WhatsApp for urgent blockers.",
      approvalProcess: "48-hour SLA on deliverable reviews via Client Portal.",
    },
  });

  const onboarding1Items = await prisma.projectOnboardingItem.count({
    where: { onboardingId: onboarding1.id },
  });
  if (onboarding1Items === 0) {
    await prisma.projectOnboardingItem.createMany({
      data: [
        {
          onboardingId: onboarding1.id,
          category: "COMMERCIAL",
          title: "Signed SOW & advance invoice settled",
          status: "COMPLETED",
          assignedToId: finance.id,
          completedAt: new Date("2026-11-18T00:00:00Z"),
          sortOrder: 1,
        },
        {
          onboardingId: onboarding1.id,
          category: "STAKEHOLDERS",
          title: "Confirm authorized deliverable approver",
          status: "COMPLETED",
          assignedToId: pm.id,
          completedAt: new Date("2026-11-02T00:00:00Z"),
          sortOrder: 2,
        },
        {
          onboardingId: onboarding1.id,
          category: "PREREQUISITES",
          title: "Collect Razorpay live webhook secret",
          status: "PENDING",
          assignedToId: member.id,
          sortOrder: 3,
        },
        {
          onboardingId: onboarding1.id,
          category: "DELIVERY_SETUP",
          title: "Configure staging environment & portal access",
          status: "COMPLETED",
          assignedToId: member.id,
          completedAt: new Date("2026-11-03T00:00:00Z"),
          sortOrder: 4,
        },
      ],
    });
  }

  const onboarding2 = await prisma.projectOnboarding.upsert({
    where: { projectId: project2.id },
    update: {},
    create: {
      agencyId: agency.id,
      projectId: project2.id,
      agreedScope: "Real-time consignment tracking portal and automated POD upload workflow.",
      deliverablesSummary: "Dispatch dashboard, driver POD mobile web view, manifest export.",
      pricingSummary: "₹6,80,000 + 18% GST.",
      paymentTerms: "Net 15 from milestone invoice.",
      primaryContactId: contact2.id,
      authorizedApproverId: contact2.id,
      communicationPrefs: "Email + bi-weekly ops review.",
      approvalProcess: "VP Operations sign-off required per milestone.",
    },
  });

  const onboarding2Items = await prisma.projectOnboardingItem.count({
    where: { onboardingId: onboarding2.id },
  });
  if (onboarding2Items === 0) {
    await prisma.projectOnboardingItem.createMany({
      data: [
        {
          onboardingId: onboarding2.id,
          category: "COMMERCIAL",
          title: "Verify Phase 1 invoice dispatch",
          status: "COMPLETED",
          assignedToId: finance.id,
          completedAt: new Date("2026-12-01T00:00:00Z"),
          sortOrder: 1,
        },
        {
          onboardingId: onboarding2.id,
          category: "PREREQUISITES",
          title: "Obtain sample dispatch manifest PDF",
          status: "PENDING",
          assignedToId: pm.id,
          sortOrder: 2,
        },
      ],
    });
  }

  console.log("Seed completed for Apex Digital (slug: apex-digital, currency: INR).");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
