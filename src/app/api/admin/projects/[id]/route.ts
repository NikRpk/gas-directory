import { NextResponse } from "next/server";
import { sanitizeExternalUrl } from "@bolmso/auth/server";
import { requireGasAdmin } from "@/lib/admin";
import { loadProjects, saveProjects } from "@/lib/projects-admin";
import type { Project } from "@/data/projects";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Update a project (toggle enabled, edit allowlisted fields). */
export async function PATCH(req: Request, ctx: Ctx) {
  const { error } = await requireGasAdmin(req);
  if (error) return error;

  try {
    const { id } = await ctx.params;
    if (!SLUG_RE.test(id)) {
      return NextResponse.json({ error: "Invalid project id" }, { status: 400 });
    }

    const body = await req.json();
    const { projects, sha } = await loadProjects();

    const idx = projects.findIndex((p) => p.id === id);
    if (idx === -1) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const existing = projects[idx];
    const patch: Partial<Project> = {};

    if (typeof body.enabled === "boolean") patch.enabled = body.enabled;
    if (typeof body.name === "string") patch.name = body.name.trim().slice(0, 120);
    if (typeof body.tagline === "string") patch.tagline = body.tagline.trim().slice(0, 300);
    if (typeof body.description === "string") patch.description = body.description.trim().slice(0, 4000);
    if (Array.isArray(body.features)) {
      patch.features = body.features
        .map((f: unknown) => String(f).trim().slice(0, 200))
        .filter(Boolean);
    }
    if (typeof body.category === "string") patch.category = body.category as Project["category"];
    if (typeof body.installNotes === "string") patch.installNotes = body.installNotes.trim().slice(0, 4000);
    if (typeof body.installType === "string") patch.installType = body.installType as Project["installType"];
    if (typeof body.hasWebApp === "boolean") patch.hasWebApp = body.hasWebApp;
    if (typeof body.internal === "boolean") patch.internal = body.internal;

    if (body.githubUrl !== undefined) {
      if (body.githubUrl === null || body.githubUrl === "") {
        patch.githubUrl = null;
      } else {
        const safeUrl = sanitizeExternalUrl(String(body.githubUrl), { allowHttp: false });
        if (!safeUrl) {
          return NextResponse.json(
            { error: "GitHub URL must be a valid https:// URL" },
            { status: 400 }
          );
        }
        patch.githubUrl = safeUrl;
      }
    }

    const updated: Project = { ...existing, ...patch, id };
    projects[idx] = updated;

    await saveProjects(projects, sha, `Admin: update project ${id}`);
    return NextResponse.json({ ok: true, project: updated });
  } catch (e) {
    console.error("[gas-app] PATCH /api/admin/projects/[id] failed:", e);
    return NextResponse.json({ error: "Failed to update project" }, { status: 500 });
  }
}

/** Remove a project entirely. */
export async function DELETE(req: Request, ctx: Ctx) {
  const { error } = await requireGasAdmin(req);
  if (error) return error;

  try {
    const { id } = await ctx.params;
    if (!SLUG_RE.test(id)) {
      return NextResponse.json({ error: "Invalid project id" }, { status: 400 });
    }

    const { projects, sha } = await loadProjects();
    const filtered = projects.filter((p) => p.id !== id);
    if (filtered.length === projects.length) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    await saveProjects(filtered, sha, `Admin: remove project ${id}`);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[gas-app] DELETE /api/admin/projects/[id] failed:", e);
    return NextResponse.json({ error: "Failed to remove project" }, { status: 500 });
  }
}
