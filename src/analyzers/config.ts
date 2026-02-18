import * as path from "node:path";
import { readFileSafe, fileExists } from "../utils/fs.js";
import type { FileEntry } from "../utils/fs.js";
import { extractEnvVars, detectLanguage } from "../utils/patterns.js";
import type { ConfigVar, StackInfo } from "../types.js";

export function analyzeConfig(
  repoRoot: string,
  files: FileEntry[],
  stack: StackInfo,
): ConfigVar[] {
  const vars: ConfigVar[] = [];
  const seen = new Set<string>();

  // Parse .env.example / .env.sample
  for (const envFile of [".env.example", ".env.sample", ".env.template"]) {
    const envPath = path.join(repoRoot, envFile);
    const content = readFileSafe(envPath);
    if (content) {
      for (const line of content.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;

        const match = trimmed.match(/^(\w+)\s*=\s*(.*)/);
        if (match && !seen.has(match[1])) {
          seen.add(match[1]);
          vars.push({
            name: match[1],
            source: envFile,
            default: match[2] || undefined,
          });
        }
      }
    }
  }

  // Scan source files for env var references
  const sourceFiles = files.filter((f) => {
    if (f.isDir) return false;
    const lang = detectLanguage(f.relative);
    return lang !== null;
  });

  for (const file of sourceFiles) {
    const content = readFileSafe(file.absolute);
    if (!content) continue;

    const envVars = extractEnvVars(content);
    for (const v of envVars) {
      if (!seen.has(v.name)) {
        seen.add(v.name);
        vars.push({
          name: v.name,
          source: `env (${file.relative}:${v.line})`,
          default: v.default,
        });
      }
    }
  }

  // Sort: required (no default) first, then by name
  vars.sort((a, b) => {
    if (!a.default && b.default) return -1;
    if (a.default && !b.default) return 1;
    return a.name.localeCompare(b.name);
  });

  return vars;
}
