import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/rbac";
import { registerAgencyWithOwner } from "@/services/agency.service";

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  agencyName: z.string().min(2),
  defaultCurrency: z.string().min(3).max(5).optional(),
});

export async function POST(req: Request) {
  try {
    const body = registerSchema.parse(await req.json());
    const result = await registerAgencyWithOwner(body);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
