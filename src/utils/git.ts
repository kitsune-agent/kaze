import { execSync } from "node:child_process";
import * as path from "node:path";

export function isGitRepo(repoRoot: string): boolean {
  try {
    execSync("git rev-parse --is-inside-work-tree", {
      cwd: repoRoot,
      stdio: "pipe",
    });
    return true;
  } catch {
    return false;
  }
}

export function getRepoName(repoRoot: string): string {
  try {
    const remote = execSync("git remote get-url origin", {
      cwd: repoRoot,
      stdio: "pipe",
      encoding: "utf-8",
    }).trim();
    // Extract repo name from URL
    const match = remote.match(/\/([^/]+?)(?:\.git)?$/);
    if (match) return match[1];
  } catch {
    // Fall through
  }
  return path.basename(repoRoot);
}

export function getRecentActivity(
  repoRoot: string,
  limit: number = 5,
): string[] {
  try {
    const log = execSync(
      `git log --oneline -${limit} --format="%h %s" 2>/dev/null`,
      {
        cwd: repoRoot,
        stdio: "pipe",
        encoding: "utf-8",
      },
    );
    return log.trim().split("\n").filter(Boolean);
  } catch {
    return [];
  }
}

export function getTrackedFiles(repoRoot: string): string[] {
  try {
    const output = execSync("git ls-files", {
      cwd: repoRoot,
      stdio: "pipe",
      encoding: "utf-8",
    });
    return output.trim().split("\n").filter(Boolean);
  } catch {
    return [];
  }
}
