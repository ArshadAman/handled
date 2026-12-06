import { NextResponse } from "next/server";
import { ApiError, handleApiError, requireSession } from "@/lib/rbac";
import { getObjectBuffer, putObjectBuffer } from "@/lib/storage";

export async function PUT(req: Request) {
  try {
    await requireSession();
    const { searchParams } = new URL(req.url);
    const key = searchParams.get("key");
    if (!key) {
      throw new ApiError(400, "Missing key query parameter", "MISSING_KEY");
    }

    const arrayBuffer = await req.arrayBuffer();
    const contentType = req.headers.get("content-type") || "application/octet-stream";
    const result = await putObjectBuffer({
      key,
      body: Buffer.from(arrayBuffer),
      contentType,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(req: Request) {
  try {
    await requireSession();
    const { searchParams } = new URL(req.url);
    const key = searchParams.get("key");
    if (!key) {
      throw new ApiError(400, "Missing key query parameter", "MISSING_KEY");
    }

    const buffer = await getObjectBuffer(key);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `inline; filename="${key.split("/").pop() || "file"}"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
