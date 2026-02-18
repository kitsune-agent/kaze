import * as path from "node:path";
import { readJsonSafe, readFileSafe, fileExists } from "../utils/fs.js";
import type { StackInfo } from "../types.js";

export function analyzeStack(repoRoot: string): StackInfo {
  const result: StackInfo = { language: "unknown" };

  // TypeScript/JavaScript
  const packageJson = readJsonSafe(path.join(repoRoot, "package.json"));
  if (packageJson) {
    const hasTsConfig = fileExists(path.join(repoRoot, "tsconfig.json"));
    result.language = hasTsConfig ? "TypeScript" : "JavaScript";
    result.packageManager = detectJsPackageManager(repoRoot);
    result.framework = detectJsFramework(packageJson);
    result.runtime = detectJsRuntime(repoRoot, packageJson);
    result.buildTool = detectJsBuildTool(packageJson);
    result.testFramework = detectJsTestFramework(packageJson);
    return result;
  }

  // Python
  const pyprojectToml = fileExists(path.join(repoRoot, "pyproject.toml"));
  const requirementsTxt = fileExists(path.join(repoRoot, "requirements.txt"));
  const setupPy = fileExists(path.join(repoRoot, "setup.py"));
  if (pyprojectToml || requirementsTxt || setupPy) {
    result.language = "Python";
    result.packageManager = pyprojectToml ? "pip (pyproject.toml)" : "pip";
    result.runtime = detectPythonRuntime(repoRoot);
    result.framework = detectPyFramework(repoRoot);
    result.testFramework = detectPyTestFramework(repoRoot);
    return result;
  }

  // Rust
  if (fileExists(path.join(repoRoot, "Cargo.toml"))) {
    result.language = "Rust";
    result.packageManager = "cargo";
    result.buildTool = "cargo";
    return result;
  }

  // Go
  if (fileExists(path.join(repoRoot, "go.mod"))) {
    result.language = "Go";
    result.packageManager = "go modules";
    const goMod = readFileSafe(path.join(repoRoot, "go.mod"));
    if (goMod) {
      const goVersion = goMod.match(/^go\s+(\S+)/m);
      if (goVersion) result.runtime = `Go ${goVersion[1]}`;
    }
    return result;
  }

  return result;
}

function detectJsPackageManager(repoRoot: string): string {
  if (fileExists(path.join(repoRoot, "bun.lockb")) || fileExists(path.join(repoRoot, "bun.lock"))) return "bun";
  if (fileExists(path.join(repoRoot, "pnpm-lock.yaml"))) return "pnpm";
  if (fileExists(path.join(repoRoot, "yarn.lock"))) return "yarn";
  return "npm";
}

function detectJsFramework(pkg: any): string | undefined {
  const allDeps = {
    ...(pkg.dependencies || {}),
    ...(pkg.devDependencies || {}),
  };
  if (allDeps["next"]) return "Next.js";
  if (allDeps["nuxt"] || allDeps["nuxt3"]) return "Nuxt";
  if (allDeps["@sveltejs/kit"]) return "SvelteKit";
  if (allDeps["svelte"]) return "Svelte";
  if (allDeps["hono"]) return "Hono";
  if (allDeps["express"]) return "Express";
  if (allDeps["fastify"]) return "Fastify";
  if (allDeps["koa"]) return "Koa";
  if (allDeps["@nestjs/core"]) return "NestJS";
  if (allDeps["react"]) return "React";
  if (allDeps["vue"]) return "Vue";
  if (allDeps["angular"] || allDeps["@angular/core"]) return "Angular";
  if (allDeps["astro"]) return "Astro";
  if (allDeps["remix"] || allDeps["@remix-run/node"]) return "Remix";
  if (allDeps["elysia"]) return "Elysia";
  return undefined;
}

function detectJsRuntime(repoRoot: string, pkg: any): string | undefined {
  // Check for Bun
  if (fileExists(path.join(repoRoot, "bun.lockb")) || fileExists(path.join(repoRoot, "bun.lock"))) return "Bun";
  // Check for Deno
  if (
    fileExists(path.join(repoRoot, "deno.json")) ||
    fileExists(path.join(repoRoot, "deno.jsonc"))
  )
    return "Deno";
  // Check engines in package.json
  if (pkg.engines?.node) return `Node.js ${pkg.engines.node}`;
  return "Node.js";
}

function detectJsBuildTool(pkg: any): string | undefined {
  const allDeps = {
    ...(pkg.dependencies || {}),
    ...(pkg.devDependencies || {}),
  };
  if (allDeps["tsup"]) return "tsup";
  if (allDeps["esbuild"]) return "esbuild";
  if (allDeps["vite"]) return "Vite";
  if (allDeps["webpack"]) return "webpack";
  if (allDeps["rollup"]) return "Rollup";
  if (allDeps["turbo"]) return "Turborepo";
  if (allDeps["tsc"] || pkg.scripts?.build?.includes("tsc")) return "tsc";
  return undefined;
}

function detectJsTestFramework(pkg: any): string | undefined {
  const allDeps = {
    ...(pkg.dependencies || {}),
    ...(pkg.devDependencies || {}),
  };
  if (allDeps["vitest"]) return "vitest";
  if (allDeps["jest"]) return "jest";
  if (allDeps["mocha"]) return "mocha";
  if (allDeps["ava"]) return "ava";
  if (allDeps["tap"]) return "tap";
  if (allDeps["playwright"]) return "Playwright";
  if (allDeps["cypress"]) return "Cypress";
  return undefined;
}

function detectPythonRuntime(repoRoot: string): string | undefined {
  const pyproject = readFileSafe(path.join(repoRoot, "pyproject.toml"));
  if (pyproject) {
    const match = pyproject.match(/requires-python\s*=\s*["']([^"']+)["']/);
    if (match) return `Python ${match[1]}`;
  }
  return "Python";
}

function detectPyFramework(repoRoot: string): string | undefined {
  const files = [
    path.join(repoRoot, "requirements.txt"),
    path.join(repoRoot, "pyproject.toml"),
    path.join(repoRoot, "setup.py"),
  ];

  for (const file of files) {
    const content = readFileSafe(file);
    if (!content) continue;

    if (/django/i.test(content)) return "Django";
    if (/fastapi/i.test(content)) return "FastAPI";
    if (/flask/i.test(content)) return "Flask";
    if (/starlette/i.test(content)) return "Starlette";
    if (/tornado/i.test(content)) return "Tornado";
    if (/aiohttp/i.test(content)) return "aiohttp";
  }
  return undefined;
}

function detectPyTestFramework(repoRoot: string): string | undefined {
  const files = [
    path.join(repoRoot, "requirements.txt"),
    path.join(repoRoot, "pyproject.toml"),
    path.join(repoRoot, "setup.py"),
  ];

  for (const file of files) {
    const content = readFileSafe(file);
    if (!content) continue;
    if (/pytest/i.test(content)) return "pytest";
    if (/unittest/i.test(content)) return "unittest";
    if (/nose/i.test(content)) return "nose";
  }

  // Check for pytest.ini or setup.cfg
  if (fileExists(path.join(repoRoot, "pytest.ini"))) return "pytest";
  if (fileExists(path.join(repoRoot, "conftest.py"))) return "pytest";

  return undefined;
}
