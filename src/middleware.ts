import { NextResponse, type NextRequest } from "next/server";
import { redirectPreservingCookies, updateBolmsoSession } from "@bolmso/auth/next";
import { isAdminEmail } from "@/lib/admin";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const { response, user, blocked } = await updateBolmsoSession(request, {
    blockBots: true,
    securityHeaders: true,
  });
  if (blocked) return response;

  // Only /admin and /api/admin need protection; everything else is public.
  const isAdminPage = pathname.startsWith("/admin");
  const isAdminApi = pathname.startsWith("/api/admin");

  if (!isAdminPage && !isAdminApi) {
    return response;
  }

  if (!user) {
    if (isAdminApi) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname);
    return redirectPreservingCookies(url, response);
  }

  if (!isAdminEmail(user.email)) {
    if (isAdminApi) {
      return NextResponse.json(
        { error: "This account is not an admin" },
        { status: 403 }
      );
    }
    const url = new URL("/login", request.url);
    url.searchParams.set("error", "not-admin");
    return redirectPreservingCookies(url, response);
  }

  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/admin/:path*"],
};
