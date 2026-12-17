import { redirect } from "next/navigation";
import { requireBolmsoAdmin, requireBolmsoUser } from "@bolmso/auth/server";
import { loadProjects } from "@/lib/projects-admin";
import AdminDashboard from "@/components/AdminDashboard";

export const dynamic = "force-dynamic";

export const metadata = { title: "Admin — Bolmsö Scripts" };

export default async function AdminPage() {
  const session = await requireBolmsoUser();
  if (!session) {
    redirect("/login?next=/admin");
  }

  const admin = await requireBolmsoAdmin({
    rawAllowlist: process.env.ADMIN_EMAILS,
    includeSiteAdmins: true,
  });
  if (!admin) {
    redirect("/login?error=not-admin");
  }

  const { projects } = await loadProjects();
  return <AdminDashboard initialProjects={projects} />;
}
