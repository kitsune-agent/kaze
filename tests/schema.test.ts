import { describe, it, expect } from "vitest";
import * as path from "node:path";
import { analyzeSchema } from "../src/analyzers/schema.js";
import { analyzeStack } from "../src/analyzers/stack.js";
import { walkRepo } from "../src/utils/fs.js";

const FIXTURES = path.join(import.meta.dirname, "fixtures");

describe("analyzeSchema", () => {
  it("detects Drizzle schema tables in TS project", () => {
    const repoRoot = path.join(FIXTURES, "ts-project");
    const stack = analyzeStack(repoRoot);
    const files = walkRepo(repoRoot);
    const schema = analyzeSchema(repoRoot, files, stack);

    expect(schema.length).toBeGreaterThan(0);

    const tableNames = schema.map((t) => t.name);
    expect(tableNames).toContain("users");
    expect(tableNames).toContain("posts");

    const usersTable = schema.find((t) => t.name === "users")!;
    expect(usersTable.columns.length).toBeGreaterThan(0);

    const emailCol = usersTable.columns.find((c) => c.name === "email");
    expect(emailCol).toBeDefined();
    expect(emailCol!.type).toBe("varchar");
  });

  it("detects SQLAlchemy models in Python project", () => {
    const repoRoot = path.join(FIXTURES, "py-project");
    const stack = analyzeStack(repoRoot);
    const files = walkRepo(repoRoot);
    const schema = analyzeSchema(repoRoot, files, stack);

    expect(schema.length).toBeGreaterThan(0);

    const tableNames = schema.map((t) => t.name);
    expect(tableNames).toContain("users");
  });
});
