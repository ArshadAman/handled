import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/rbac";
import { acceptInviteByToken, getInviteByToken } from "@/services/agency.service";

const acceptSchema = z.object({
  name: z.string().min(2),
  password: z.string().min(6).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const invite = await getInviteByToken(token);
    return NextResponse.json({ invite });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = acceptSchema.parse(await req.json());
    const result = await acceptInviteByToken({
      token,
      name: body.name,
      password: body.password,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
