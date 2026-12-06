import { NextResponse } from "next/server";
import { RequestStatus } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { createClientRequest, listRequests } from "@/services/request.service";

const createRequestSchema = z.object({
  projectId: z.string().min(1),
  clientId: z.string().min(1),
  title: z.string().min(2),
  description: z.string().min(2),
});

export async function GET(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "request:read" });
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") || undefined;
    const clientId = searchParams.get("clientId") || undefined;
    const statusParam = searchParams.get("status") as RequestStatus | null;
    const requests = await listRequests({
      agencyId: ctx.agencyId,
      projectId,
      clientId,
      status: statusParam ?? undefined,
    });
    return NextResponse.json({ requests });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "request:triage" });
    const body = createRequestSchema.parse(await req.json());
    const request = await createClientRequest({
      agencyId: ctx.agencyId,
      projectId: body.projectId,
      clientId: body.clientId,
      createdById: ctx.userId,
      title: body.title,
      description: body.description,
    });
    return NextResponse.json({ request }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
