import { describe, it, expect } from "vitest";
import * as path from "node:path";
import { analyzeEntries } from "../src/analyzers/entries.js";
import { analyzeStack } from "../src/analyzers/stack.js";
import { walkRepo } from "../src/utils/fs.js";

const FIXTURES = path.join(import.meta.dirname, "fixtures");

describe("analyzeEntries", () => {
  it("finds entry points in TS project", () => {
    const repoRoot = path.join(FIXTURES, "ts-project");
    const stack = analyzeStack(repoRoot);
    const files = walkRepo(repoRoot);
    const entries = analyzeEntries(repoRoot, files, stack);

    expect(entries.length).toBeGreaterThan(0);
    const entryFiles = entries.map((e) => e.file);
    expect(entryFiles).toContain("src/index.ts");
  });

  it("finds entry points in Python project", () => {
    const repoRoot = path.join(FIXTURES, "py-project");
    const stack = analyzeStack(repoRoot);
    const files = walkRepo(repoRoot);
    const entries = analyzeEntries(repoRoot, files, stack);

    expect(entries.length).toBeGreaterThan(0);
    const entryFiles = entries.map((e) => e.file);
    expect(entryFiles.some((f) => f.includes("main.py"))).toBe(true);
  });
});
