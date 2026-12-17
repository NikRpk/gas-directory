import { NextResponse } from "next/server";
import {
  requireBolmsoUser,
  resolveBolmsoAdminAccess,
  tryCreateBolmsoAdminClient,
} from "@bolmso/auth/server";

export const dynamic = "force-dynamic";

/** Returns the current signed-in user and their admin role. */
export async function GET() {
  try {
    const session = await requireBolmsoUser();
    if (!session) {
      return NextResponse.json({ user: null, isAdmin: false, role: "none" });
    }
    const supabaseAdmin = tryCreateBolmsoAdminClient();
    const access = await resolveBolmsoAdminAccess({
      user: session.user,
      rawAllowlist: process.env.ADMIN_EMAILS,
      supabase: session.supabase,
      supabaseAdmin: supabaseAdmin ?? undefined,
      includeSiteAdmins: true,
    });
    return NextResponse.json({
      user: { email: session.user.email },
      isAdmin: access.isAdmin,
      isSiteAdmin: access.isSiteAdmin,
      role: access.role,
    });
  } catch {
    return NextResponse.json({ user: null, isAdmin: false, role: "none" });
  }
}
