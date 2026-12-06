import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { createClient, listClients } from "@/services/client.service";

const createClientSchema = z.object({
  name: z.string().min(2),
  companyName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export async function GET() {
  try {
    const ctx = await requireAgencyContext({ permission: "client:read" });
    const clients = await listClients(ctx.agencyId);
    return NextResponse.json({ clients });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "client:write" });
    const body = createClientSchema.parse(await req.json());
    const client = await createClient({
      agencyId: ctx.agencyId,
      actorId: ctx.userId,
      ...body,
    });
    return NextResponse.json({ client }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
