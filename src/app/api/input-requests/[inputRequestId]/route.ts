import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import {
  getInputRequestById,
  updateInputRequest,
} from "@/services/input-request.service";

const updateSchema = z.object({
  title: z.string().min(2).optional(),
  description: z.string().min(2).optional(),
  requiredInfo: z.string().min(2).optional(),
  assignedContactId: z.string().min(1).nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ inputRequestId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:read" });
    const { inputRequestId } = await context.params;
    const inputRequest = await getInputRequestById(ctx.agencyId, inputRequestId);
    return NextResponse.json({ inputRequest });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ inputRequestId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:write" });
    const { inputRequestId } = await context.params;
    const body = updateSchema.parse(await req.json());
    const inputRequest = await updateInputRequest({
      agencyId: ctx.agencyId,
      inputRequestId,
      actorId: ctx.userId,
      title: body.title,
      description: body.description,
      requiredInfo: body.requiredInfo,
      assignedContactId: body.assignedContactId,
      dueAt: body.dueAt !== undefined ? (body.dueAt ? new Date(body.dueAt) : null) : undefined,
    });
    return NextResponse.json({ inputRequest });
  } catch (error) {
    return handleApiError(error);
  }
}
