import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import {
  addDeliverableVersion,
  createDeliverableUploadUrl,
} from "@/services/deliverable.service";

const uploadUrlSchema = z.object({
  action: z.literal("presign"),
  fileName: z.string().min(1),
  contentType: z.string().min(1),
});

const addVersionSchema = z.object({
  fileKey: z.string().min(1),
  fileName: z.string().min(1),
  fileSize: z.number().int().nonnegative(),
  mimeType: z.string().min(1),
  notes: z.string().nullable().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ deliverableId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "deliverable:write" });
    const { deliverableId } = await context.params;
    const raw = await req.json();

    if (raw?.action === "presign") {
      const body = uploadUrlSchema.parse(raw);
      const upload = await createDeliverableUploadUrl({
        agencyId: ctx.agencyId,
        deliverableId,
        fileName: body.fileName,
        contentType: body.contentType,
      });
      return NextResponse.json({ upload });
    }

    const body = addVersionSchema.parse(raw);
    const result = await addDeliverableVersion({
      agencyId: ctx.agencyId,
      deliverableId,
      uploadedById: ctx.userId,
      ...body,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
