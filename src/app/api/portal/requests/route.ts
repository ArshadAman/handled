import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError, handleApiError, requireClientPortalContext } from "@/lib/rbac";
import { addRequestComment, createClientRequest } from "@/services/request.service";

const createPortalRequestSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(2),
  description: z.string().min(2),
});

const portalCommentSchema = z.object({
  requestId: z.string().min(1),
  body: z.string().min(1),
});

export async function GET() {
  try {
    const ctx = await requireClientPortalContext();
    const requests = await prisma.clientRequest.findMany({
      where: {
        agencyId: ctx.agencyId,
        clientId: ctx.clientId,
      },
      include: {
        project: { select: { id: true, name: true } },
        comments: {
          where: { isInternal: false },
          include: { author: { select: { id: true, name: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ requests });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireClientPortalContext();
    const raw = await req.json();

    if (raw?.requestId) {
      const body = portalCommentSchema.parse(raw);
      const ownsRequest = await prisma.clientRequest.findFirst({
        where: {
          id: body.requestId,
          agencyId: ctx.agencyId,
          clientId: ctx.clientId,
        },
      });
      if (!ownsRequest) {
        throw new ApiError(404, "Request not found", "REQUEST_NOT_FOUND");
      }
      const comment = await addRequestComment({
        agencyId: ctx.agencyId,
        requestId: body.requestId,
        authorId: ctx.userId,
        body: body.body,
        isInternal: false,
      });
      return NextResponse.json({ comment }, { status: 201 });
    }

    const body = createPortalRequestSchema.parse(raw);
    const request = await createClientRequest({
      agencyId: ctx.agencyId,
      projectId: body.projectId,
      clientId: ctx.clientId,
      createdById: ctx.userId,
      title: body.title,
      description: body.description,
    });
    return NextResponse.json({ request }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
