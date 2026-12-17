import { NextResponse } from "next/server";
import { requireGasAdmin } from "@/lib/admin";
import { loadProjects, saveProjects } from "@/lib/projects-admin";
import { deleteRepoFile, getRepoFile, putRepoFile } from "@/lib/github";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SAFE_FILENAME_RE = /^[a-z0-9-]+-[a-z0-9]+\.(png|jpg|gif|webp)$/;

const ALLOWED_TYPES: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
};
const MAX_SIZE = 5 * 1024 * 1024; // 5 MB

function matchesImageMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === "image/png") {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (mime === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === "image/gif") {
    const sig = buf.subarray(0, 6).toString("ascii");
    return sig === "GIF87a" || sig === "GIF89a";
  }
  if (mime === "image/webp") {
    return (
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

/** Upload a screenshot for a project. */
export async function POST(req: Request, ctx: Ctx) {
  const { error } = await requireGasAdmin(req);
  if (error) return error;

  try {
    const { id } = await ctx.params;
    if (!SLUG_RE.test(id)) {
      return NextResponse.json({ error: "Invalid project id" }, { status: 400 });
    }

    const { projects, sha } = await loadProjects();
    const project = projects.find((p) => p.id === id);
    if (!project) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Only png, jpg, gif or webp images are allowed" },
        { status: 400 }
      );
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "Image must be under 5 MB" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!matchesImageMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: "File contents do not match the declared image type" },
        { status: 400 }
      );
    }

    const baseName =
      (file.name || "screenshot")
        .replace(/\.[^.]+$/, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || "screenshot";
    const filename = `${baseName}-${Date.now().toString(36)}${ext}`;
    const repoPath = `public/screenshots/${id}/${filename}`;
    const publicPath = `/screenshots/${id}/${filename}`;

    await putRepoFile(repoPath, buffer, `Admin: add screenshot for ${id}`);

    project.screenshots = [...(project.screenshots || []), publicPath];
    await saveProjects(projects, sha, `Admin: link screenshot for ${id}`);

    return NextResponse.json({ ok: true, path: publicPath });
  } catch (e) {
    console.error("[gas-app] POST screenshots failed:", e);
    return NextResponse.json({ error: "Failed to upload screenshot" }, { status: 500 });
  }
}

/** Remove a screenshot from a project. */
export async function DELETE(req: Request, ctx: Ctx) {
  const { error } = await requireGasAdmin(req);
  if (error) return error;

  try {
    const { id } = await ctx.params;
    if (!SLUG_RE.test(id)) {
      return NextResponse.json({ error: "Invalid project id" }, { status: 400 });
    }

    const path = new URL(req.url).searchParams.get("path") || "";
    const prefix = `/screenshots/${id}/`;
    const filename = path.startsWith(prefix) ? path.slice(prefix.length) : "";
    if (!filename || filename.includes("/") || filename.includes("\\") || filename.includes("%") || !SAFE_FILENAME_RE.test(filename)) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 });
    }

    const { projects, sha } = await loadProjects();
    const project = projects.find((p) => p.id === id);
    if (!project) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (!(project.screenshots || []).includes(path)) {
      return NextResponse.json({ error: "Screenshot not found on project" }, { status: 404 });
    }

    const repoPath = `public/screenshots/${id}/${filename}`;
    const existing = await getRepoFile(repoPath);
    if (existing) {
      await deleteRepoFile(repoPath, `Admin: remove screenshot for ${id}`, existing.sha);
    }

    project.screenshots = (project.screenshots || []).filter((s) => s !== path);
    await saveProjects(projects, sha, `Admin: unlink screenshot for ${id}`);

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[gas-app] DELETE screenshots failed:", e);
    return NextResponse.json({ error: "Failed to remove screenshot" }, { status: 500 });
  }
}
