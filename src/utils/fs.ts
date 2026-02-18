import * as fs from "node:fs";
import * as path from "node:path";

const BINARY_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".ico", ".svg", ".webp", ".bmp",
  ".mp3", ".mp4", ".wav", ".avi", ".mov", ".flac",
  ".zip", ".tar", ".gz", ".bz2", ".7z", ".rar",
  ".woff", ".woff2", ".ttf", ".eot", ".otf",
  ".pdf", ".doc", ".docx", ".xls", ".xlsx",
  ".exe", ".dll", ".so", ".dylib", ".o", ".a",
  ".pyc", ".pyo", ".class", ".jar",
  ".lock", ".lockb", ".map",
  ".sqlite", ".db",
]);

const ALWAYS_IGNORE = new Set([
  "node_modules", ".git", "__pycache__", ".next", ".nuxt",
  "dist", "build", "target", "vendor", ".venv", "venv",
  ".tox", ".mypy_cache", ".pytest_cache", ".ruff_cache",
  "coverage", ".coverage", ".nyc_output",
  ".DS_Store", "Thumbs.db",
  // Lock/generated files (files, not just dirs)
  "package-lock.json", "yarn.lock", "pnpm-lock.yaml",
  "Pipfile.lock", "poetry.lock", "Cargo.lock", "go.sum",
  "Gemfile.lock", "composer.lock",
]);

export interface GitIgnoreRule {
  pattern: string;
  negated: boolean;
  dirOnly: boolean;
  regex: RegExp;
}

function parseGitignoreLine(line: string): GitIgnoreRule | null {
  let trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) return null;

  let negated = false;
  if (trimmed.startsWith("!")) {
    negated = true;
    trimmed = trimmed.slice(1);
  }

  const dirOnly = trimmed.endsWith("/");
  if (dirOnly) trimmed = trimmed.slice(0, -1);

  // Convert glob to regex
  let regexStr = trimmed
    .replace(/[.+^${}()|[\]\\]/g, "\\$&") // escape regex chars (but not * and ?)
    .replace(/\*\*/g, "{{GLOBSTAR}}") // temp placeholder
    .replace(/\*/g, "[^/]*")
    .replace(/\?/g, "[^/]")
    .replace(/\{\{GLOBSTAR\}\}/g, ".*");

  // If pattern doesn't contain /, match against filename only
  if (!trimmed.includes("/")) {
    regexStr = `(^|/)${regexStr}(/|$)`;
  } else {
    // Remove leading slash for matching
    if (regexStr.startsWith("\\/")) regexStr = regexStr.slice(2);
    regexStr = `(^|/)${regexStr}(/|$)`;
  }

  return {
    pattern: trimmed,
    negated,
    dirOnly,
    regex: new RegExp(regexStr),
  };
}

function loadGitignore(repoRoot: string): GitIgnoreRule[] {
  const gitignorePath = path.join(repoRoot, ".gitignore");
  if (!fs.existsSync(gitignorePath)) return [];

  const content = fs.readFileSync(gitignorePath, "utf-8");
  const rules: GitIgnoreRule[] = [];
  for (const line of content.split("\n")) {
    const rule = parseGitignoreLine(line);
    if (rule) rules.push(rule);
  }
  return rules;
}

function isIgnoredByGitignore(
  relativePath: string,
  isDir: boolean,
  rules: GitIgnoreRule[],
): boolean {
  let ignored = false;
  for (const rule of rules) {
    if (rule.dirOnly && !isDir) continue;
    if (rule.regex.test(relativePath)) {
      ignored = !rule.negated;
    }
  }
  return ignored;
}

export function isBinaryFile(filePath: string): boolean {
  return BINARY_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

export interface WalkOptions {
  extraIgnore?: string[];
}

export interface FileEntry {
  absolute: string;
  relative: string;
  isDir: boolean;
}

export function walkRepo(
  repoRoot: string,
  options: WalkOptions = {},
): FileEntry[] {
  const gitignoreRules = loadGitignore(repoRoot);
  const extraPatterns = (options.extraIgnore || []).map((p) =>
    parseGitignoreLine(p),
  ).filter(Boolean) as GitIgnoreRule[];
  const allRules = [...gitignoreRules, ...extraPatterns];
  const results: FileEntry[] = [];

  function walk(dir: string) {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const name = entry.name;
      if (ALWAYS_IGNORE.has(name)) continue;

      const absolute = path.join(dir, name);
      const relative = path.relative(repoRoot, absolute);
      const isDir = entry.isDirectory();

      if (isIgnoredByGitignore(relative, isDir, allRules)) continue;

      if (isDir) {
        results.push({ absolute, relative, isDir: true });
        walk(absolute);
      } else {
        if (!isBinaryFile(name)) {
          results.push({ absolute, relative, isDir: false });
        }
      }
    }
  }

  walk(repoRoot);
  return results;
}

export function readFileSafe(filePath: string): string | null {
  try {
    return fs.readFileSync(filePath, "utf-8");
  } catch {
    return null;
  }
}

export function fileExists(filePath: string): boolean {
  return fs.existsSync(filePath);
}

export function readJsonSafe(filePath: string): any | null {
  const content = readFileSafe(filePath);
  if (!content) return null;
  try {
    return JSON.parse(content);
  } catch {
    return null;
  }
}

export function countLines(content: string): number {
  if (!content) return 0;
  return content.split("\n").length;
}

export function getRelativePath(repoRoot: string, filePath: string): string {
  return path.relative(repoRoot, filePath);
}
