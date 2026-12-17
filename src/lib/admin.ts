import { NextResponse } from "next/server";
import {
  getBolmsoAdminEmails,
  isBolmsoAdminEmail,
  requireBolmsoAdmin,
  requireSameOrigin,
} from "@bolmso/auth/server";

export function adminEmails(): string[] {
  return getBolmsoAdminEmails();
}

export function isAdminEmail(email: string | undefined | null): boolean {
  return isBolmsoAdminEmail(email);
}

/**
 * Enforces site-wide bolmso.app admin OR gas-app ADMIN_EMAILS allowlist
 * (with confirmed email) plus optional same-origin CSRF validation.
 */
export async function requireGasAdmin(request?: Request) {
  if (request) {
    const csrfError = requireSameOrigin(request);
    if (csrfError) return { error: csrfError, auth: null };
  }

  const auth = await requireBolmsoAdmin({
    rawAllowlist: process.env.ADMIN_EMAILS,
    includeSiteAdmins: true,
  });

  if (!auth) {
    return {
      error: NextResponse.json({ error: "Admin access required" }, { status: 403 }),
      auth: null,
    };
  }

  return { error: null, auth };
}
