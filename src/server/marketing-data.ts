import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import { GITHUB_REPO } from "@/lib/site";

/** GitHub star count, cached for hours; null if GitHub can't be reached (the UI then hides it). */
export async function getGithubStars(): Promise<number | null> {
  "use cache";
  cacheLife("hours");
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}`, { headers: { accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const j = (await res.json()) as { stargazers_count?: number };
    return typeof j.stargazers_count === "number" ? j.stargazers_count : null;
  } catch {
    return null;
  }
}

/** Real numbers from docs/requirements/status.csv, read at build time. */
export async function getRequirementStats(): Promise<{ total: number; built: number; partial: number }> {
  "use cache";
  cacheLife("days");
  try {
    const csv = await readFile(join(process.cwd(), "docs/requirements/status.csv"), "utf8");
    // id and status never contain commas or quotes; later columns may span lines, so match rows by ID.
    const rows = [...csv.matchAll(/^((?:FR|NFR|TR)-[A-Z0-9]+-\d{3}|(?:AC|AT|VAL|DL)-\d{3}),([^,\n]*)/gm)].map((m) => m[2]);
    return { total: rows.length, built: rows.filter((s) => s === "Built").length, partial: rows.filter((s) => s === "Partial").length };
  } catch {
    return { total: 0, built: 0, partial: 0 };
  }
}
