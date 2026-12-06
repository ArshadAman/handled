import { NextResponse } from "next/server";
import {
  ClientInputRequestStatus,
  WaitingOnClientReason,
} from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import {
  createInputRequest,
  listInputRequests,
} from "@/services/input-request.service";

const createInputRequestSchema = z.object({
  clientId: z.string().min(1),
  projectId: z.string().min(1).nullable().optional(),
  title: z.string().min(2),
  description: z.string().min(2),
  requiredInfo: z.string().min(2),
  assignedContactId: z.string().min(1).nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
  waitingOnClientReason: z.nativeEnum(WaitingOnClientReason).optional(),
});

export async function GET(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:read" });
    const { searchParams } = new URL(req.url);
    const clientId = searchParams.get("clientId") || undefined;
    const projectId = searchParams.get("projectId") || undefined;
    const assignedContactId = searchParams.get("assignedContactId") || undefined;
    const statusParam = searchParams.get("status");
    const status =
      statusParam &&
      Object.values(ClientInputRequestStatus).includes(
        statusParam as ClientInputRequestStatus
      )
        ? (statusParam as ClientInputRequestStatus)
        : undefined;

    const inputRequests = await listInputRequests({
      agencyId: ctx.agencyId,
      clientId,
      projectId,
      status,
      assignedContactId,
    });
    return NextResponse.json({ inputRequests });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:write" });
    const body = createInputRequestSchema.parse(await req.json());
    const inputRequest = await createInputRequest({
      agencyId: ctx.agencyId,
      clientId: body.clientId,
      projectId: body.projectId,
      title: body.title,
      description: body.description,
      requiredInfo: body.requiredInfo,
      assignedContactId: body.assignedContactId,
      dueAt: body.dueAt ? new Date(body.dueAt) : null,
      requestedById: ctx.userId,
      waitingOnClientReason: body.waitingOnClientReason,
    });
    return NextResponse.json({ inputRequest }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
