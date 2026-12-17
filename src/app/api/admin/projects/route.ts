import { NextResponse } from "next/server";
import { sanitizeExternalUrl } from "@bolmso/auth/server";
import { requireGasAdmin } from "@/lib/admin";
import { loadProjects, saveProjects, slugify } from "@/lib/projects-admin";
import type { Project } from "@/data/projects";

export const dynamic = "force-dynamic";

/** List all projects (latest committed state from GitHub). */
export async function GET() {
  const { error } = await requireGasAdmin();
  if (error) return error;

  try {
    const { projects } = await loadProjects();
    return NextResponse.json({ projects });
  } catch (e) {
    console.error("[gas-app] GET /api/admin/projects failed:", e);
    return NextResponse.json({ error: "Failed to load projects" }, { status: 500 });
  }
}

/** Add a new project. */
export async function POST(req: Request) {
  const { error } = await requireGasAdmin(req);
  if (error) return error;

  try {
    const body = await req.json();
    const { projects, sha } = await loadProjects();

    const id = slugify(body.id || body.name || "");
    if (!id) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    if (projects.some((p) => p.id === id)) {
      return NextResponse.json(
        { error: `A project with id "${id}" already exists` },
        { status: 409 }
      );
    }

    let safeGithubUrl: string | null = null;
    if (body.githubUrl) {
      safeGithubUrl = sanitizeExternalUrl(String(body.githubUrl), { allowHttp: false });
      if (!safeGithubUrl) {
        return NextResponse.json(
          { error: "GitHub URL must be a valid https:// URL" },
          { status: 400 }
        );
      }
    }

    const project: Project = {
      id,
      enabled: Boolean(body.enabled ?? true),
      name: String(body.name ?? id).trim().slice(0, 120),
      tagline: String(body.tagline ?? "").trim().slice(0, 300),
      description: String(body.description ?? "").trim().slice(0, 4000),
      features: Array.isArray(body.features)
        ? body.features.map((f: unknown) => String(f).trim().slice(0, 200)).filter(Boolean)
        : [],
      category: body.category ?? "Utilities",
      githubUrl: safeGithubUrl,
      installNotes: String(body.installNotes ?? "").trim().slice(0, 4000),
      installType: body.installType ?? "sheet-bound",
      hasWebApp: Boolean(body.hasWebApp ?? false),
      screenshots: [],
      ...(body.internal ? { internal: true } : {}),
    };

    await saveProjects([...projects, project], sha, `Admin: add project ${id}`);
    return NextResponse.json({ ok: true, project });
  } catch (e) {
    console.error("[gas-app] POST /api/admin/projects failed:", e);
    return NextResponse.json({ error: "Failed to create project" }, { status: 500 });
  }
}
