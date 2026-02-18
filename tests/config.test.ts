import { describe, it, expect } from "vitest";
import * as path from "node:path";
import { analyzeConfig } from "../src/analyzers/config.js";
import { analyzeStack } from "../src/analyzers/stack.js";
import { walkRepo } from "../src/utils/fs.js";

const FIXTURES = path.join(import.meta.dirname, "fixtures");

describe("analyzeConfig", () => {
  it("detects env vars from .env.example and source files", () => {
    const repoRoot = path.join(FIXTURES, "ts-project");
    const stack = analyzeStack(repoRoot);
    const files = walkRepo(repoRoot);
    const config = analyzeConfig(repoRoot, files, stack);

    expect(config.length).toBeGreaterThan(0);

    const varNames = config.map((v) => v.name);
    expect(varNames).toContain("DATABASE_URL");
    expect(varNames).toContain("PORT");
  });

  it("detects Python env vars", () => {
    const repoRoot = path.join(FIXTURES, "py-project");
    const stack = analyzeStack(repoRoot);
    const files = walkRepo(repoRoot);
    const config = analyzeConfig(repoRoot, files, stack);

    expect(config.length).toBeGreaterThan(0);

    const varNames = config.map((v) => v.name);
    expect(varNames).toContain("HOST");
    expect(varNames).toContain("PORT");
  });
});
