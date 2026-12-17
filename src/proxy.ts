import { createBolmsoProxy } from "@bolmso/auth/next";

export const proxy = createBolmsoProxy({
  authMode: "public",
  adminPaths: ["/admin", "/api/admin"],
  useAdminEmailsEnv: true,
  csrfProtection: true,
  blockBots: true,
  securityHeaders: true,
});

export const config = {
  matcher: [
    "/api/:path*",
    "/admin/:path*",
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
