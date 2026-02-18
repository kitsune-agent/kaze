import { describe, it, expect } from "vitest";
import * as path from "node:path";
import { scan } from "../src/scanner.js";

const FIXTURES = path.join(import.meta.dirname, "fixtures");

describe("scan (integration)", () => {
  it("generates markdown output for TS project", () => {
    const output = scan({
      path: path.join(FIXTURES, "ts-project"),
      format: "md",
      depth: "deep",
      ignore: [],
      noGit: true,
    });

    expect(output).toContain("# 風 Architecture:");
    expect(output).toContain("## Tech Stack");
    expect(output).toContain("TypeScript");
    expect(output).toContain("Hono");
    expect(output).toContain("## Entry Points");
    expect(output).toContain("## Module Map");
    expect(output).toContain("## API Surface");
    expect(output).toContain("## Database Schema");
    expect(output).toContain("## Config");
    expect(output).toContain("## Health Signals");
  });

  it("generates JSON output", () => {
    const output = scan({
      path: path.join(FIXTURES, "ts-project"),
      format: "json",
      depth: "deep",
      ignore: [],
      noGit: true,
    });

    const parsed = JSON.parse(output);
    expect(parsed.projectName).toBe("ts-project");
    expect(parsed.stack.language).toBe("TypeScript");
    expect(parsed.entryPoints.length).toBeGreaterThan(0);
    expect(parsed.api.length).toBeGreaterThan(0);
    expect(parsed.schema.length).toBeGreaterThan(0);
  });

  it("shallow mode skips deep analysis", () => {
    const output = scan({
      path: path.join(FIXTURES, "ts-project"),
      format: "json",
      depth: "shallow",
      ignore: [],
      noGit: true,
    });

    const parsed = JSON.parse(output);
    expect(parsed.stack.language).toBe("TypeScript");
    expect(parsed.dependencies).toEqual([]);
    expect(parsed.api).toEqual([]);
    expect(parsed.schema).toEqual([]);
  });

  it("generates valid output for Python project", () => {
    const output = scan({
      path: path.join(FIXTURES, "py-project"),
      format: "json",
      depth: "deep",
      ignore: [],
      noGit: true,
    });

    const parsed = JSON.parse(output);
    expect(parsed.stack.language).toBe("Python");
    expect(parsed.stack.framework).toBe("FastAPI");
    expect(parsed.api.length).toBeGreaterThan(0);
    expect(parsed.schema.length).toBeGreaterThan(0);
  });

  it("generates valid output for its own repo", () => {
    const output = scan({
      path: path.join(import.meta.dirname, ".."),
      format: "md",
      depth: "deep",
      ignore: [],
      noGit: true,
    });

    expect(output).toContain("# 風 Architecture:");
    expect(output).toContain("TypeScript");
    expect(output).toContain("vitest");
  });
});
