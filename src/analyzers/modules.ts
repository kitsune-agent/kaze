import * as path from "node:path";
import { readFileSafe, countLines } from "../utils/fs.js";
import type { FileEntry } from "../utils/fs.js";
import type { ModuleEntry, StackInfo } from "../types.js";

const DIR_ANNOTATIONS: Record<string, string> = {
  src: "Source code",
  lib: "Library code",
  app: "Application code",
  bin: "Executables",
  cmd: "CLI commands",
  config: "Configuration",
  configs: "Configuration",
  scripts: "Build/utility scripts",
  test: "Tests",
  tests: "Tests",
  spec: "Test specs",
  specs: "Test specs",
  __tests__: "Tests",
  fixtures: "Test fixtures",
  docs: "Documentation",
  doc: "Documentation",
  public: "Static assets",
  static: "Static assets",
  assets: "Assets",
  styles: "Stylesheets",
  css: "Stylesheets",
  images: "Images",
  img: "Images",
  components: "UI components",
  pages: "Page components",
  views: "View templates",
  templates: "Templates",
  layouts: "Layout templates",
  routes: "Route handlers",
  api: "API endpoints",
  controllers: "Controllers",
  services: "Service layer",
  models: "Data models",
  entities: "Data entities",
  schemas: "Schema definitions",
  types: "Type definitions",
  interfaces: "Interface definitions",
  utils: "Utilities",
  helpers: "Helper functions",
  hooks: "React hooks",
  middleware: "Middleware",
  middlewares: "Middleware",
  plugins: "Plugins",
  db: "Database",
  database: "Database",
  migrations: "Database migrations",
  seeds: "Database seeds",
  seeders: "Database seeds",
  providers: "Providers",
  guards: "Route guards",
  decorators: "Decorators",
  interceptors: "Interceptors",
  pipes: "Validation pipes",
  resolvers: "GraphQL resolvers",
  workers: "Background workers",
  jobs: "Background jobs",
  tasks: "Task definitions",
  cron: "Scheduled tasks",
  i18n: "Internationalization",
  locales: "Locale files",
  vendor: "Third-party code",
  internal: "Internal modules",
  pkg: "Package code",
  dist: "Built output",
  build: "Build output",
  ".github": "GitHub config",
};

export function analyzeModules(
  repoRoot: string,
  files: FileEntry[],
  stack: StackInfo,
): ModuleEntry[] {
  // Build a tree structure from the flat file list
  const tree = buildTree(repoRoot, files, stack);
  return tree;
}

interface TreeNode {
  name: string;
  relativePath: string;
  isDir: boolean;
  children: Map<string, TreeNode>;
  fileCount: number;
}

function buildTree(
  repoRoot: string,
  files: FileEntry[],
  stack: StackInfo,
): ModuleEntry[] {
  const root: TreeNode = {
    name: "",
    relativePath: "",
    isDir: true,
    children: new Map(),
    fileCount: 0,
  };

  // Sort files for consistent output
  const sortedFiles = [...files].sort((a, b) =>
    a.relative.localeCompare(b.relative),
  );

  for (const file of sortedFiles) {
    const parts = file.relative.split(path.sep);
    let current = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!current.children.has(part)) {
        current.children.set(part, {
          name: part,
          relativePath: parts.slice(0, i + 1).join("/"),
          isDir: i < parts.length - 1 || file.isDir,
          children: new Map(),
          fileCount: 0,
        });
      }
      current = current.children.get(part)!;
      if (!file.isDir) current.fileCount++;
    }
  }

  return convertTree(repoRoot, root, stack, 0);
}

function convertTree(
  repoRoot: string,
  node: TreeNode,
  stack: StackInfo,
  depth: number,
): ModuleEntry[] {
  const entries: ModuleEntry[] = [];

  // Sort: directories first, then files, alphabetically within each group
  const children = [...node.children.values()].sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  for (const child of children) {
    // Skip deep nesting for brevity
    if (depth > 3) continue;

    const annotation = child.isDir
      ? annotateDir(child.name, child)
      : annotateFile(repoRoot, child, stack);

    const entry: ModuleEntry = {
      path: child.relativePath,
      annotation,
    };

    if (child.isDir && child.children.size > 0) {
      const subEntries = convertTree(repoRoot, child, stack, depth + 1);
      // If dir has many children, summarize
      if (child.children.size > 15 && depth > 0) {
        const fileCount = countFilesRecursive(child);
        entry.annotation += ` (${fileCount} files)`;
      } else {
        entry.children = subEntries;
      }
    }

    entries.push(entry);
  }

  return entries;
}

function countFilesRecursive(node: TreeNode): number {
  let count = 0;
  for (const child of node.children.values()) {
    if (child.isDir) {
      count += countFilesRecursive(child);
    } else {
      count++;
    }
  }
  return count;
}

function annotateDir(name: string, node: TreeNode): string {
  const known = DIR_ANNOTATIONS[name.toLowerCase()];
  if (known) return known;

  // Check for migration directories
  if (name === "migrations" || name === "migrate") {
    const fileCount = countFilesRecursive(node);
    return `Database migrations (${fileCount} files)`;
  }

  return "";
}

function annotateFile(
  repoRoot: string,
  node: TreeNode,
  stack: StackInfo,
): string {
  const fullPath = path.join(repoRoot, node.relativePath);
  const ext = path.extname(node.name);
  const baseName = path.basename(node.name, ext);

  // Known config files
  const configAnnotation = getConfigFileAnnotation(node.name);
  if (configAnnotation) return configAnnotation;

  // For source files, try to extract a brief description
  const content = readFileSafe(fullPath);
  if (!content) return "";

  const lines = countLines(content);

  // Check first non-empty line for a file-level description comment
  const contentLines = content.split("\n");
  for (const cl of contentLines.slice(0, 3)) {
    const trimmed = cl.trim();
    if (!trimmed) continue;
    // Only match lines that ARE comments (start with // or # or /*)
    const descComment = trimmed.match(
      /^(?:\/\/|#|\/\*)\s*(.{10,60}?)(?:\*\/|\s*$)/,
    );
    if (descComment) {
      const desc = descComment[1].trim();
      // Filter out shebangs, lint directives, encoding declarations
      if (desc.startsWith("!") || desc.startsWith("eslint") || desc.startsWith("coding")) break;
      return desc;
    }
    break; // First non-empty line isn't a comment, stop
  }

  // Annotate based on content patterns
  if (/export\s+default\s+function/.test(content)) {
    return `Default export (${lines} lines)`;
  }
  const classMatch = content.match(/^(?:export\s+)?(?:abstract\s+)?class\s+(\w+)/m);
  if (classMatch) {
    return `${classMatch[1]} class`;
  }

  return lines > 200 ? `(${lines} lines)` : "";
}

function getConfigFileAnnotation(name: string): string | undefined {
  const configs: Record<string, string> = {
    "package.json": "Node.js package config",
    "tsconfig.json": "TypeScript config",
    "tsconfig.build.json": "TypeScript build config",
    ".eslintrc.js": "ESLint config",
    ".eslintrc.json": "ESLint config",
    "eslint.config.js": "ESLint flat config",
    "eslint.config.mjs": "ESLint flat config",
    ".prettierrc": "Prettier config",
    ".prettierrc.json": "Prettier config",
    "prettier.config.js": "Prettier config",
    "vitest.config.ts": "Vitest config",
    "vitest.config.js": "Vitest config",
    "jest.config.js": "Jest config",
    "jest.config.ts": "Jest config",
    "webpack.config.js": "Webpack config",
    "vite.config.ts": "Vite config",
    "vite.config.js": "Vite config",
    "rollup.config.js": "Rollup config",
    "tailwind.config.js": "Tailwind CSS config",
    "tailwind.config.ts": "Tailwind CSS config",
    "postcss.config.js": "PostCSS config",
    "next.config.js": "Next.js config",
    "next.config.mjs": "Next.js config",
    "nuxt.config.ts": "Nuxt config",
    "svelte.config.js": "SvelteKit config",
    "astro.config.mjs": "Astro config",
    "Dockerfile": "Docker build config",
    "docker-compose.yml": "Docker Compose config",
    "docker-compose.yaml": "Docker Compose config",
    ".dockerignore": "Docker ignore rules",
    ".gitignore": "Git ignore rules",
    ".gitattributes": "Git attributes",
    ".editorconfig": "Editor config",
    ".env.example": "Environment template",
    ".env.sample": "Environment template",
    "Makefile": "Make build rules",
    "Cargo.toml": "Rust package config",
    "go.mod": "Go module config",
    "pyproject.toml": "Python project config",
    "setup.py": "Python package config",
    "setup.cfg": "Python package config",
    "requirements.txt": "Python dependencies",
    "Pipfile": "Pipenv dependencies",
    "Gemfile": "Ruby dependencies",
    "compose.yaml": "Docker Compose config",
    "compose.yml": "Docker Compose config",
    "renovate.json": "Renovate config",
    ".nvmrc": "Node version config",
    ".node-version": "Node version config",
    ".tool-versions": "asdf tool versions",
    "LICENSE": "License",
    "LICENSE.md": "License",
  };
  return configs[name];
}
