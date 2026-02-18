import * as path from "node:path";
import { walkRepo } from "./utils/fs.js";
import { isGitRepo, getRepoName } from "./utils/git.js";
import { analyzeStack } from "./analyzers/stack.js";
import { analyzeEntries } from "./analyzers/entries.js";
import { analyzeModules } from "./analyzers/modules.js";
import { analyzeDeps } from "./analyzers/deps.js";
import { analyzeApi } from "./analyzers/api.js";
import { analyzeSchema } from "./analyzers/schema.js";
import { analyzeConfig } from "./analyzers/config.js";
import { analyzeTests } from "./analyzers/tests.js";
import { analyzeBuild } from "./analyzers/build.js";
import { analyzeHealth } from "./analyzers/health.js";
import { formatMarkdown } from "./formatters/markdown.js";
import { formatJson } from "./formatters/json.js";
import type { AnalysisResult, KazeOptions } from "./types.js";

export function scan(options: KazeOptions): string {
  const repoRoot = path.resolve(options.path);
  const isShallow = options.depth === "shallow";

  // Get project name
  const projectName =
    !options.noGit && isGitRepo(repoRoot)
      ? getRepoName(repoRoot)
      : path.basename(repoRoot);

  // Walk the repo
  const files = walkRepo(repoRoot, { extraIgnore: options.ignore });

  // Run analyzers
  const stack = analyzeStack(repoRoot);
  const entryPoints = analyzeEntries(repoRoot, files, stack);
  const moduleMap = analyzeModules(repoRoot, files, stack);

  // Deep analysis sections
  let dependencies = isShallow ? [] : analyzeDeps(repoRoot, files, stack);
  const api = isShallow ? [] : analyzeApi(repoRoot, files, stack);
  const schema = isShallow ? [] : analyzeSchema(repoRoot, files, stack);
  const config = isShallow ? [] : analyzeConfig(repoRoot, files, stack);
  const tests = isShallow
    ? { testFiles: 0, patterns: [], areas: [] }
    : analyzeTests(repoRoot, files, stack);
  const build = isShallow
    ? { deployScripts: [] }
    : analyzeBuild(repoRoot, files, stack);
  const health = isShallow
    ? { todos: [], largeFiles: [], circularDeps: [] }
    : analyzeHealth(repoRoot, files, dependencies);

  const result: AnalysisResult = {
    projectName,
    scanDate: new Date().toISOString().split("T")[0],
    stack,
    entryPoints,
    moduleMap,
    dependencies,
    api,
    schema,
    config,
    tests,
    build,
    health,
  };

  // Format output
  if (options.format === "json") {
    return formatJson(result);
  }
  return formatMarkdown(result);
}
