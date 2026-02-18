import * as path from "node:path";
import type { FileEntry } from "../utils/fs.js";
import type { TestInfo, StackInfo } from "../types.js";

const TEST_PATTERNS = [
  /\.test\.\w+$/,
  /\.spec\.\w+$/,
  /_test\.\w+$/,
  /_spec\.\w+$/,
  /^test_.*\.py$/,
  /^tests?\/.*\.\w+$/,
  /^spec\/.*\.\w+$/,
  /^__tests__\/.*\.\w+$/,
];

export function analyzeTests(
  repoRoot: string,
  files: FileEntry[],
  stack: StackInfo,
): TestInfo {
  const testFiles: string[] = [];

  for (const file of files) {
    if (file.isDir) continue;

    const baseName = path.basename(file.relative);
    const isTest = TEST_PATTERNS.some((p) => p.test(file.relative) || p.test(baseName));
    if (isTest) {
      testFiles.push(file.relative);
    }
  }

  // Detect test patterns
  const patterns = new Set<string>();
  for (const f of testFiles) {
    if (f.match(/\.test\.\w+$/)) patterns.add("**/*.test.*");
    if (f.match(/\.spec\.\w+$/)) patterns.add("**/*.spec.*");
    if (f.match(/_test\.\w+$/)) patterns.add("**/*_test.*");
    if (f.match(/^test_/)) patterns.add("test_*.*");
    if (f.startsWith("tests/")) patterns.add("tests/**/*");
    if (f.startsWith("test/")) patterns.add("test/**/*");
    if (f.startsWith("__tests__/")) patterns.add("__tests__/**/*");
    if (f.startsWith("spec/")) patterns.add("spec/**/*");
  }

  // Detect covered areas (directories that have corresponding test files)
  const areas = new Set<string>();
  for (const f of testFiles) {
    const dir = path.dirname(f);
    // Get the tested area (strip test dir prefix)
    const parts = dir.split("/");
    if (
      parts[0] === "tests" ||
      parts[0] === "test" ||
      parts[0] === "__tests__" ||
      parts[0] === "spec"
    ) {
      if (parts.length > 1) areas.add(parts.slice(1).join("/"));
    } else {
      // Co-located test
      areas.add(dir);
    }
  }

  return {
    framework: stack.testFramework,
    testFiles: testFiles.length,
    patterns: [...patterns],
    areas: [...areas].sort(),
  };
}
