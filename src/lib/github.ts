// Minimal GitHub Contents API client.
const GH_API = "https://api.github.com";
const BRANCH = "main";

function repo(): string {
  const repo = process.env.GITHUB_REPO;
  if (!repo || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
    throw new Error("GITHUB_REPO env var is not configured");
  }
  return repo;
}

function headers(): Record<string, string> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN env var is not configured");
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function encodeRepoPath(rawPath: string): string {
  const segments = rawPath.split("/").filter(Boolean);
  if (segments.length === 0) throw new Error("Invalid repository path");
  for (const seg of segments) {
    if (seg === "." || seg === ".." || seg.includes("\\") || seg.includes("\0")) {
      throw new Error("Invalid repository path segment");
    }
  }
  return segments.map((s) => encodeURIComponent(s)).join("/");
}

export interface RepoFile {
  content: string; // decoded utf-8
  sha: string;
}

export async function getRepoFile(path: string): Promise<RepoFile | null> {
  const encoded = encodeRepoPath(path);
  const res = await fetch(
    `${GH_API}/repos/${repo()}/contents/${encoded}?ref=${BRANCH}`,
    { headers: headers(), cache: "no-store" }
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`GitHub read failed (${res.status})`);
  }
  const json = await res.json();
  return {
    content: Buffer.from(json.content, "base64").toString("utf8"),
    sha: json.sha,
  };
}

export async function putRepoFile(
  path: string,
  content: string | Buffer,
  message: string,
  sha?: string
): Promise<void> {
  const encoded = encodeRepoPath(path);
  const body: Record<string, unknown> = {
    message,
    branch: BRANCH,
    content: Buffer.isBuffer(content)
      ? content.toString("base64")
      : Buffer.from(content, "utf8").toString("base64"),
  };
  if (sha) body.sha = sha;

  const res = await fetch(
    `${GH_API}/repos/${repo()}/contents/${encoded}`,
    {
      method: "PUT",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
  if (!res.ok) {
    throw new Error(`GitHub write failed (${res.status})`);
  }
}

export async function deleteRepoFile(
  path: string,
  message: string,
  sha: string
): Promise<void> {
  const encoded = encodeRepoPath(path);
  const res = await fetch(
    `${GH_API}/repos/${repo()}/contents/${encoded}`,
    {
      method: "DELETE",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify({ message, sha, branch: BRANCH }),
    }
  );
  if (!res.ok) {
    throw new Error(`GitHub delete failed (${res.status})`);
  }
}
