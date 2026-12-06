import { NextResponse } from "next/server";
import { InvoiceStatus } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { createInvoice, listInvoices } from "@/services/invoice.service";

const createInvoiceSchema = z.object({
  projectId: z.string().min(1),
  clientId: z.string().min(1),
  invoiceNumber: z.string().optional(),
  currency: z.string().min(3).max(5).optional(),
  taxMinor: z.number().int().nonnegative().optional(),
  dueDate: z.string().datetime(),
  lineItems: z
    .array(
      z.object({
        description: z.string().min(1),
        quantity: z.number().positive(),
        unitAmountMinor: z.number().int().nonnegative(),
      })
    )
    .min(1),
  notes: z.string().nullable().optional(),
});

export async function GET(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "invoice:read" });
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") || undefined;
    const clientId = searchParams.get("clientId") || undefined;
    const statusParam = searchParams.get("status") as InvoiceStatus | null;
    const invoices = await listInvoices({
      agencyId: ctx.agencyId,
      projectId,
      clientId,
      status: statusParam ?? undefined,
    });
    return NextResponse.json({ invoices });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "invoice:write" });
    const body = createInvoiceSchema.parse(await req.json());
    const invoice = await createInvoice({
      agencyId: ctx.agencyId,
      actorId: ctx.userId,
      projectId: body.projectId,
      clientId: body.clientId,
      invoiceNumber: body.invoiceNumber,
      currency: body.currency,
      taxMinor: body.taxMinor,
      dueDate: new Date(body.dueDate),
      lineItems: body.lineItems,
      notes: body.notes,
    });
    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
