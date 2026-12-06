import { NextResponse } from "next/server";
import { ClientStatus } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { getClientById, updateClient } from "@/services/client.service";

const updateClientSchema = z.object({
  name: z.string().min(2).optional(),
  companyName: z.string().min(2).optional(),
  email: z.string().email().optional(),
  phone: z.string().nullable().optional(),
  status: z.nativeEnum(ClientStatus).optional(),
  notes: z.string().nullable().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ clientId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "client:read" });
    const { clientId } = await context.params;
    const client = await getClientById(ctx.agencyId, clientId);
    return NextResponse.json({ client });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ clientId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "client:write" });
    const { clientId } = await context.params;
    const body = updateClientSchema.parse(await req.json());
    const client = await updateClient(ctx.agencyId, clientId, ctx.userId, body);
    return NextResponse.json({ client });
  } catch (error) {
    return handleApiError(error);
  }
}
