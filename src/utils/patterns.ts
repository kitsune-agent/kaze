// Import detection patterns per language

export interface ImportMatch {
  source: string; // the module/file being imported
  isRelative: boolean;
}

// TypeScript/JavaScript imports
const TS_IMPORT_PATTERNS = [
  // import ... from "..."
  /import\s+(?:[\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g,
  // import "..."
  /import\s+['"]([^'"]+)['"]/g,
  // require("...")
  /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  // dynamic import("...")
  /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
];

// Python imports
const PY_IMPORT_PATTERNS = [
  // from ... import ...
  /from\s+([\w.]+)\s+import/g,
  // import ...
  /^import\s+([\w.]+)/gm,
];

// Rust imports
const RUST_IMPORT_PATTERNS = [
  // use crate::...
  /use\s+(crate::[\w:]+)/g,
  // use ...
  /use\s+([\w:]+)/g,
  // mod ...
  /mod\s+(\w+)/g,
];

// Go imports
const GO_IMPORT_PATTERNS = [
  // import "..."
  /import\s+"([^"]+)"/g,
  // import ( "..." )
  /import\s+\(([^)]+)\)/gs,
];

export function extractImports(
  content: string,
  language: string,
): ImportMatch[] {
  const matches: ImportMatch[] = [];
  const seen = new Set<string>();

  let patterns: RegExp[];
  switch (language) {
    case "typescript":
    case "javascript":
      patterns = TS_IMPORT_PATTERNS;
      break;
    case "python":
      patterns = PY_IMPORT_PATTERNS;
      break;
    case "rust":
      patterns = RUST_IMPORT_PATTERNS;
      break;
    case "go":
      patterns = GO_IMPORT_PATTERNS;
      break;
    default:
      return [];
  }

  for (const pattern of patterns) {
    // Reset lastIndex for each use
    const regex = new RegExp(pattern.source, pattern.flags);
    let match: RegExpExecArray | null;
    while ((match = regex.exec(content)) !== null) {
      let source = match[1];
      if (!source) continue;

      // For Go multi-import blocks, split lines
      if (language === "go" && source.includes("\n")) {
        const lines = source.split("\n");
        for (const line of lines) {
          const trimmed = line.trim().replace(/^"(.*)"$/, "$1");
          if (trimmed && !seen.has(trimmed)) {
            seen.add(trimmed);
            matches.push({ source: trimmed, isRelative: false });
          }
        }
        continue;
      }

      if (seen.has(source)) continue;
      seen.add(source);

      const isRelative =
        language === "typescript" || language === "javascript"
          ? source.startsWith(".")
          : language === "python"
            ? !source.includes(".") || source.startsWith(".")
            : language === "rust"
              ? source.startsWith("crate::")
              : false;

      matches.push({ source, isRelative });
    }
  }

  return matches;
}

// Route detection patterns

export interface RouteMatch {
  method: string;
  path: string;
  line: number;
}

// Express/Hono/Fastify patterns
const JS_ROUTE_PATTERNS = [
  // app.get("/path", ...) or router.get("/path", ...)
  /\b(?:app|router|server)\.(get|post|put|patch|delete|options|head|all)\s*\(\s*['"`]([^'"`]+)['"`]/gi,
  // .route("/path").get(...).post(...)
  /\.route\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/gi,
];

// Python Flask/FastAPI patterns
const PY_ROUTE_PATTERNS = [
  // @app.route("/path", methods=["GET"])
  /@(?:app|blueprint|router)\.route\s*\(\s*['"]([^'"]+)['"]/gi,
  // @app.get("/path") or @router.post("/path")
  /@(?:app|blueprint|router)\.(get|post|put|patch|delete)\s*\(\s*['"]([^'"]+)['"]/gi,
];

export function extractRoutes(
  content: string,
  language: string,
): RouteMatch[] {
  const routes: RouteMatch[] = [];
  const lines = content.split("\n");

  if (language === "typescript" || language === "javascript") {
    for (const pattern of JS_ROUTE_PATTERNS) {
      const regex = new RegExp(pattern.source, pattern.flags);
      let match: RegExpExecArray | null;
      while ((match = regex.exec(content)) !== null) {
        const beforeMatch = content.slice(0, match.index);
        const lineNum = beforeMatch.split("\n").length;

        // Skip matches inside comments
        const matchLine = lines[lineNum - 1];
        if (matchLine && isCommentLine(matchLine)) continue;

        if (match[0].includes(".route")) {
          routes.push({ method: "ALL", path: match[1], line: lineNum });
        } else {
          routes.push({
            method: match[1].toUpperCase(),
            path: match[2],
            line: lineNum,
          });
        }
      }
    }
  } else if (language === "python") {
    for (const pattern of PY_ROUTE_PATTERNS) {
      const regex = new RegExp(pattern.source, pattern.flags);
      let match: RegExpExecArray | null;
      while ((match = regex.exec(content)) !== null) {
        const beforeMatch = content.slice(0, match.index);
        const lineNum = beforeMatch.split("\n").length;

        // Skip matches inside comments
        const matchLine = lines[lineNum - 1];
        if (matchLine && isCommentLine(matchLine)) continue;

        if (match[2]) {
          routes.push({ method: match[1].toUpperCase(), path: match[2], line: lineNum });
        } else {
          const methodsMatch = content
            .slice(match.index)
            .match(/methods\s*=\s*\[([^\]]+)\]/);
          const method = methodsMatch
            ? methodsMatch[1].replace(/['"]/g, "").trim()
            : "GET";
          routes.push({ method: method.toUpperCase(), path: match[1], line: lineNum });
        }
      }
    }
  }

  return routes;
}

function isCommentLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith("//") || trimmed.startsWith("#") || trimmed.startsWith("*") || trimmed.startsWith("/*");
}

// Export detection patterns
export interface ExportMatch {
  name: string;
  kind: "function" | "class" | "variable" | "type" | "default";
  line: number;
}

export function extractExports(
  content: string,
  language: string,
): ExportMatch[] {
  const exports: ExportMatch[] = [];

  if (language === "typescript" || language === "javascript") {
    const lines = content.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // export default
      if (/export\s+default\s+/.test(line)) {
        const nameMatch = line.match(
          /export\s+default\s+(?:function|class)?\s*(\w+)/,
        );
        exports.push({
          name: nameMatch ? nameMatch[1] : "default",
          kind: "default",
          line: i + 1,
        });
        continue;
      }

      // export function/class/const/let/var/type/interface
      const match = line.match(
        /export\s+(?:async\s+)?(function|class|const|let|var|type|interface|enum)\s+(\w+)/,
      );
      if (match) {
        const kind =
          match[1] === "function"
            ? "function"
            : match[1] === "class"
              ? "class"
              : match[1] === "type" || match[1] === "interface" || match[1] === "enum"
                ? "type"
                : "variable";
        exports.push({ name: match[2], kind, line: i + 1 });
      }
    }
  }

  return exports;
}

// Environment variable detection
export interface EnvVarMatch {
  name: string;
  default?: string;
  line: number;
}

export function extractEnvVars(content: string): EnvVarMatch[] {
  const vars: EnvVarMatch[] = [];
  const seen = new Set<string>();
  const lines = content.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Skip comment lines
    if (isCommentLine(line)) continue;

    // process.env.VAR or process.env["VAR"]
    const nodeMatches = [
      ...line.matchAll(/process\.env\.(\w+)/g),
      ...line.matchAll(/process\.env\[['"](\w+)['"]\]/g),
    ];
    for (const match of nodeMatches) {
      if (!seen.has(match[1])) {
        seen.add(match[1]);
        // Try to find default: process.env.X || "default" or ?? "default"
        const defaultMatch = line.match(
          new RegExp(
            `process\\.env(?:\\.|\\[['"])${match[1]}(?:['"]\\])?\\.?\\s*(?:\\|\\||\\?\\?)\\s*['"]([^'"]*)['""]`,
          ),
        );
        vars.push({
          name: match[1],
          default: defaultMatch ? defaultMatch[1] : undefined,
          line: i + 1,
        });
      }
    }

    // os.environ.get("VAR", "default") or os.environ["VAR"] or os.getenv("VAR")
    const pyMatches = [
      ...line.matchAll(/os\.environ\.get\s*\(\s*['"](\w+)['"](?:\s*,\s*['"]([^'"]*)['"'])?\s*\)/g),
      ...line.matchAll(/os\.environ\[['"](\w+)['"]\]/g),
      ...line.matchAll(/os\.getenv\s*\(\s*['"](\w+)['"](?:\s*,\s*['"]([^'"]*)['"'])?\s*\)/g),
    ];
    for (const match of pyMatches) {
      if (!seen.has(match[1])) {
        seen.add(match[1]);
        vars.push({
          name: match[1],
          default: match[2] || undefined,
          line: i + 1,
        });
      }
    }
  }

  return vars;
}

// Detect language from file extension
export function detectLanguage(
  filePath: string,
): string | null {
  const ext = filePath.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "ts":
    case "tsx":
    case "mts":
    case "cts":
      return "typescript";
    case "js":
    case "jsx":
    case "mjs":
    case "cjs":
      return "javascript";
    case "py":
    case "pyw":
      return "python";
    case "rs":
      return "rust";
    case "go":
      return "go";
    default:
      return null;
  }
}
