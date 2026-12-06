import { NextResponse } from "next/server";
import { RequestClassification, RequestStatus } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { getRequestById, triageClientRequest } from "@/services/request.service";

const triageSchema = z.object({
  classification: z.nativeEnum(RequestClassification).optional(),
  status: z.nativeEnum(RequestStatus).optional(),
  estimatedMinor: z.number().int().nonnegative().nullable().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ requestId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "request:read" });
    const { requestId } = await context.params;
    const request = await getRequestById(ctx.agencyId, requestId, {
      includeInternalComments: true,
    });
    return NextResponse.json({ request });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ requestId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "request:triage" });
    const { requestId } = await context.params;
    const body = triageSchema.parse(await req.json());
    const request = await triageClientRequest({
      agencyId: ctx.agencyId,
      requestId,
      reviewerId: ctx.userId,
      ...body,
    });
    return NextResponse.json({ request });
  } catch (error) {
    return handleApiError(error);
  }
}
