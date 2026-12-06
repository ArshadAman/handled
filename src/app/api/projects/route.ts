import { NextResponse } from "next/server";
import {
  PaymentGatePolicy,
  ProjectClientStatus,
  ProjectInternalStatus,
  WaitingOnClientReason,
} from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { createProject, listProjects } from "@/services/project.service";

const createProjectSchema = z.object({
  clientId: z.string().min(1),
  name: z.string().min(2),
  description: z.string().nullable().optional(),
  internalStatus: z.nativeEnum(ProjectInternalStatus).optional(),
  clientVisibleStatus: z.nativeEnum(ProjectClientStatus).optional(),
  clientStatusSummary: z.string().nullable().optional(),
  startDate: z.string().datetime().nullable().optional(),
  targetDate: z.string().datetime().nullable().optional(),
  budgetMinor: z.number().int().nonnegative().nullable().optional(),
  currency: z.string().min(3).max(5).optional(),
  waitingOnClientReason: z.nativeEnum(WaitingOnClientReason).optional(),
  paymentGatePolicy: z.nativeEnum(PaymentGatePolicy).optional(),
});

export async function GET(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:read" });
    const { searchParams } = new URL(req.url);
    const clientId = searchParams.get("clientId") || undefined;
    const projects = await listProjects(ctx.agencyId, clientId);
    return NextResponse.json({ projects });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:write" });
    const body = createProjectSchema.parse(await req.json());
    const project = await createProject({
      agencyId: ctx.agencyId,
      actorId: ctx.userId,
      clientId: body.clientId,
      name: body.name,
      description: body.description,
      internalStatus: body.internalStatus,
      clientVisibleStatus: body.clientVisibleStatus,
      clientStatusSummary: body.clientStatusSummary,
      startDate: body.startDate ? new Date(body.startDate) : null,
      targetDate: body.targetDate ? new Date(body.targetDate) : null,
      budgetMinor: body.budgetMinor,
      currency: body.currency,
      waitingOnClientReason: body.waitingOnClientReason,
      paymentGatePolicy: body.paymentGatePolicy,
    });
    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
