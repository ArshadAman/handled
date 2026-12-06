import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

interface AuthTokenPayload {
  sub?: string;
  memberships?: unknown[];
  clientContacts?: unknown[];
}

export async function middleware(req: NextRequest) {
  const secret = process.env.AUTH_SECRET;
  const token = ((await getToken({
    req,
    secret,
    cookieName: "__Secure-authjs.session-token",
  })) ??
    (await getToken({
      req,
      secret,
      cookieName: "authjs.session-token",
    }))) as AuthTokenPayload | null;

  const { pathname, search } = req.nextUrl;

  if (!token?.sub) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const isAppRoute = pathname === "/app" || pathname.startsWith("/app/");
  const isPortalRoute = pathname === "/portal" || pathname.startsWith("/portal/");
  const memberships = Array.isArray(token.memberships) ? token.memberships : [];
  const clientContacts = Array.isArray(token.clientContacts)
    ? token.clientContacts
    : [];

  if (isAppRoute && clientContacts.length > 0 && memberships.length === 0) {
    return NextResponse.redirect(new URL("/portal", req.url));
  }

  if (isPortalRoute && memberships.length > 0 && clientContacts.length === 0) {
    return NextResponse.redirect(new URL("/app", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*", "/portal/:path*"],
};
