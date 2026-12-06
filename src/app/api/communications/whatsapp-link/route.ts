import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { buildWhatsAppLink } from "@/services/communication.service";

const linkSchema = z.object({
  phone: z.string().min(7),
  message: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    await requireAgencyContext({ permission: "communication:read" });
    const body = linkSchema.parse(await req.json());
    const result = buildWhatsAppLink(body);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
