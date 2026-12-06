import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { addRequestComment } from "@/services/request.service";

const commentSchema = z.object({
  body: z.string().min(1),
  isInternal: z.boolean().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ requestId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "request:read" });
    const { requestId } = await context.params;
    const body = commentSchema.parse(await req.json());
    const comment = await addRequestComment({
      agencyId: ctx.agencyId,
      requestId,
      authorId: ctx.userId,
      body: body.body,
      isInternal: body.isInternal,
    });
    return NextResponse.json({ comment }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
