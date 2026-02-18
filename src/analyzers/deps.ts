import * as path from "node:path";
import { readFileSafe } from "../utils/fs.js";
import type { FileEntry } from "../utils/fs.js";
import { extractImports, detectLanguage } from "../utils/patterns.js";
import type { DependencyEdge, StackInfo } from "../types.js";

export function analyzeDeps(
  repoRoot: string,
  files: FileEntry[],
  stack: StackInfo,
): DependencyEdge[] {
  const edges: DependencyEdge[] = [];
  const sourceFiles = files.filter((f) => !f.isDir && detectLanguage(f.relative));

  for (const file of sourceFiles) {
    const content = readFileSafe(file.absolute);
    if (!content) continue;

    const lang = detectLanguage(file.relative);
    if (!lang) continue;

    const imports = extractImports(content, lang);

    for (const imp of imports) {
      if (!imp.isRelative) continue;

      // Resolve relative import to a file path
      const resolved = resolveImport(
        repoRoot,
        file.relative,
        imp.source,
        lang,
        sourceFiles,
      );
      if (resolved) {
        edges.push({ from: file.relative, to: resolved });
      }
    }
  }

  return edges;
}

function resolveImport(
  repoRoot: string,
  fromFile: string,
  importSource: string,
  language: string,
  allFiles: FileEntry[],
): string | null {
  if (language === "typescript" || language === "javascript") {
    return resolveJsImport(repoRoot, fromFile, importSource, allFiles);
  }
  if (language === "python") {
    return resolvePyImport(importSource, allFiles);
  }
  return null;
}

function resolveJsImport(
  repoRoot: string,
  fromFile: string,
  importSource: string,
  allFiles: FileEntry[],
): string | null {
  const fromDir = path.dirname(fromFile);
  const resolved = path.normalize(path.join(fromDir, importSource));

  // Try exact match
  const exactFile = allFiles.find((f) => f.relative === resolved);
  if (exactFile) return exactFile.relative;

  // Strip existing extension and try alternatives
  // (handles TS projects that import with .js extension)
  const extensions = [".ts", ".tsx", ".js", ".jsx", ".mts", ".mjs"];
  const withoutExt = resolved.replace(/\.\w+$/, "");

  for (const ext of extensions) {
    const withExt = allFiles.find((f) => f.relative === withoutExt + ext);
    if (withExt) return withExt.relative;
  }

  // Also try appending extensions to original (for extensionless imports)
  for (const ext of extensions) {
    const withExt = allFiles.find((f) => f.relative === resolved + ext);
    if (withExt) return withExt.relative;
  }

  // Try /index files
  const indexBases = [resolved, withoutExt];
  for (const base of indexBases) {
    for (const ext of extensions) {
      const indexFile = allFiles.find(
        (f) => f.relative === path.join(base, `index${ext}`),
      );
      if (indexFile) return indexFile.relative;
    }
  }

  return null;
}

function resolvePyImport(
  importSource: string,
  allFiles: FileEntry[],
): string | null {
  // Convert dotted module path to file path
  const asPath = importSource.replace(/\./g, "/");

  // Try as file
  const pyFile = allFiles.find(
    (f) => f.relative === asPath + ".py" || f.relative === asPath + "/__init__.py",
  );
  if (pyFile) return pyFile.relative;

  return null;
}
