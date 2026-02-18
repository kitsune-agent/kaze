import { describe, it, expect } from "vitest";
import * as path from "node:path";
import { analyzeStack } from "../src/analyzers/stack.js";

const FIXTURES = path.join(import.meta.dirname, "fixtures");

describe("analyzeStack", () => {
  it("detects TypeScript project with Hono framework", () => {
    const result = analyzeStack(path.join(FIXTURES, "ts-project"));
    expect(result.language).toBe("TypeScript");
    expect(result.framework).toBe("Hono");
    expect(result.packageManager).toBe("npm");
    expect(result.buildTool).toBe("tsup");
    expect(result.testFramework).toBe("vitest");
  });

  it("detects Python project with FastAPI", () => {
    const result = analyzeStack(path.join(FIXTURES, "py-project"));
    expect(result.language).toBe("Python");
    expect(result.framework).toBe("FastAPI");
    expect(result.runtime).toContain("Python");
    expect(result.testFramework).toBe("pytest");
  });

  it("returns unknown for empty directory", () => {
    const result = analyzeStack(path.join(FIXTURES));
    expect(result.language).toBe("unknown");
  });
});
