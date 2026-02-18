import * as path from "node:path";
import { readJsonSafe, readFileSafe, fileExists } from "../utils/fs.js";
import type { FileEntry } from "../utils/fs.js";
import type { EntryPoint, StackInfo } from "../types.js";

const COMMON_ENTRY_NAMES = new Set([
  "index", "main", "app", "server", "cli", "bin", "mod", "lib",
]);

export function analyzeEntries(
  repoRoot: string,
  files: FileEntry[],
  stack: StackInfo,
): EntryPoint[] {
  const entries: EntryPoint[] = [];

  // Check package.json for explicit entry points
  const packageJson = readJsonSafe(path.join(repoRoot, "package.json"));
  if (packageJson) {
    if (packageJson.main) {
      entries.push({
        file: packageJson.main,
        description: describeEntry(repoRoot, packageJson.main, "main entry"),
      });
    }
    if (packageJson.bin) {
      if (typeof packageJson.bin === "string") {
        entries.push({ file: packageJson.bin, description: "CLI entry point" });
      } else {
        for (const [name, binPath] of Object.entries(packageJson.bin)) {
          entries.push({
            file: binPath as string,
            description: `CLI entry point (${name})`,
          });
        }
      }
    }
    if (packageJson.exports) {
      if (typeof packageJson.exports === "string") {
        if (!entries.find((e) => e.file === packageJson.exports)) {
          entries.push({
            file: packageJson.exports,
            description: "Package export entry",
          });
        }
      }
    }

    // Check scripts for start/dev commands
    if (packageJson.scripts?.start) {
      const script = packageJson.scripts.start;
      const match = script.match(/(?:node|ts-node|tsx|bun)\s+(\S+)/);
      if (match && !entries.find((e) => e.file === match[1])) {
        entries.push({
          file: match[1],
          description: describeEntry(repoRoot, match[1], "start script target"),
        });
      }
    }
  }

  // Check for Python entry points
  if (stack.language === "Python") {
    const pyEntries = [
      "main.py", "app.py", "manage.py", "wsgi.py", "asgi.py",
      "cli.py", "__main__.py", "run.py",
    ];
    for (const name of pyEntries) {
      for (const file of files) {
        if (file.relative === name || file.relative.endsWith(`/${name}`)) {
          entries.push({
            file: file.relative,
            description: describeEntry(repoRoot, file.absolute, getPyEntryDescription(name)),
          });
        }
      }
    }
  }

  // Check for Rust entry points
  if (stack.language === "Rust") {
    for (const file of files) {
      if (file.relative === "src/main.rs") {
        entries.push({ file: file.relative, description: "Binary entry point" });
      }
      if (file.relative === "src/lib.rs") {
        entries.push({ file: file.relative, description: "Library entry point" });
      }
    }
  }

  // Check for Go entry points
  if (stack.language === "Go") {
    for (const file of files) {
      if (file.relative.endsWith("main.go")) {
        entries.push({
          file: file.relative,
          description: "Go main entry point",
        });
      }
    }
  }

  // Scan for common entry files if we haven't found many
  if (entries.length < 2) {
    const srcFiles = files.filter(
      (f) =>
        !f.isDir &&
        (f.relative.startsWith("src/") || f.relative.startsWith("lib/")),
    );
    for (const file of srcFiles) {
      const baseName = path.basename(file.relative, path.extname(file.relative));
      if (
        COMMON_ENTRY_NAMES.has(baseName) &&
        !entries.find((e) => e.file === file.relative)
      ) {
        entries.push({
          file: file.relative,
          description: describeEntry(repoRoot, file.absolute, `${baseName} module`),
        });
      }
    }
  }

  return entries;
}

function describeEntry(
  repoRoot: string,
  filePath: string,
  fallback: string,
): string {
  const absolute = path.isAbsolute(filePath)
    ? filePath
    : path.join(repoRoot, filePath);
  const content = readFileSafe(absolute);
  if (!content) return fallback;

  // Check for server bootstrap
  if (/\.listen\s*\(/.test(content) || /createServer/.test(content)) {
    const portMatch = content.match(
      /(?:port|PORT)\s*(?:=|:|\|\|)\s*(\d+)/,
    );
    return portMatch
      ? `HTTP server bootstrap (port ${portMatch[1]})`
      : "HTTP server bootstrap";
  }

  // Check for CLI
  if (
    /process\.argv/.test(content) ||
    /argparse|ArgumentParser|click\.command|typer/.test(content) ||
    /yargs|commander|meow/.test(content)
  ) {
    return "CLI entry point";
  }

  return fallback;
}

function getPyEntryDescription(name: string): string {
  switch (name) {
    case "manage.py":
      return "Django management entry";
    case "wsgi.py":
      return "WSGI application entry";
    case "asgi.py":
      return "ASGI application entry";
    case "app.py":
      return "Application entry";
    case "main.py":
      return "Main entry point";
    case "cli.py":
      return "CLI entry point";
    case "__main__.py":
      return "Package entry point";
    case "run.py":
      return "Run script";
    default:
      return "Entry point";
  }
}
