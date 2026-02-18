import { describe, it, expect } from "vitest";
import * as path from "node:path";
import { analyzeApi } from "../src/analyzers/api.js";
import { analyzeStack } from "../src/analyzers/stack.js";
import { walkRepo } from "../src/utils/fs.js";

const FIXTURES = path.join(import.meta.dirname, "fixtures");

describe("analyzeApi", () => {
  it("detects routes in TS project", () => {
    const repoRoot = path.join(FIXTURES, "ts-project");
    const stack = analyzeStack(repoRoot);
    const files = walkRepo(repoRoot);
    const api = analyzeApi(repoRoot, files, stack);

    expect(api.length).toBeGreaterThan(0);

    const methods = api.map((e) => e.method);
    expect(methods).toContain("GET");
    expect(methods).toContain("POST");

    const paths = api.map((e) => e.path);
    expect(paths).toContain("/users");
    expect(paths).toContain("/users/:id");
  });

  it("detects routes in Python project", () => {
    const repoRoot = path.join(FIXTURES, "py-project");
    const stack = analyzeStack(repoRoot);
    const files = walkRepo(repoRoot);
    const api = analyzeApi(repoRoot, files, stack);

    expect(api.length).toBeGreaterThan(0);

    const paths = api.map((e) => e.path);
    expect(paths).toContain("/users");
  });
});
