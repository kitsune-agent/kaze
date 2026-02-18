import { readFileSafe } from "../utils/fs.js";
import type { FileEntry } from "../utils/fs.js";
import {
  extractRoutes,
  extractExports,
  detectLanguage,
} from "../utils/patterns.js";
import type { ApiEndpoint, StackInfo } from "../types.js";

export function analyzeApi(
  repoRoot: string,
  files: FileEntry[],
  stack: StackInfo,
): ApiEndpoint[] {
  const endpoints: ApiEndpoint[] = [];
  const sourceFiles = files.filter((f) => !f.isDir);

  for (const file of sourceFiles) {
    const lang = detectLanguage(file.relative);
    if (!lang) continue;

    const content = readFileSafe(file.absolute);
    if (!content) continue;

    // Extract HTTP routes
    const routes = extractRoutes(content, lang);
    for (const route of routes) {
      endpoints.push({
        method: route.method,
        path: route.path,
        handler: `${file.relative}:${route.line}`,
      });
    }
  }

  // Sort by path then method
  endpoints.sort((a, b) => {
    const pathCmp = a.path.localeCompare(b.path);
    if (pathCmp !== 0) return pathCmp;
    return a.method.localeCompare(b.method);
  });

  return endpoints;
}
