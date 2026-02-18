import { describe, it, expect } from "vitest";
import * as path from "node:path";
import { analyzeDeps } from "../src/analyzers/deps.js";
import { analyzeStack } from "../src/analyzers/stack.js";
import { walkRepo } from "../src/utils/fs.js";

const FIXTURES = path.join(import.meta.dirname, "fixtures");

describe("analyzeDeps", () => {
  it("detects internal dependencies in TS project", () => {
    const repoRoot = path.join(FIXTURES, "ts-project");
    const stack = analyzeStack(repoRoot);
    const files = walkRepo(repoRoot);
    const deps = analyzeDeps(repoRoot, files, stack);

    expect(deps.length).toBeGreaterThan(0);

    // api.ts should depend on services/user.ts
    const apiDep = deps.find(
      (d) => d.from.includes("routes/api.ts") && d.to.includes("services/user.ts"),
    );
    expect(apiDep).toBeDefined();

    // user.ts should depend on db/schema.ts
    const userDep = deps.find(
      (d) => d.from.includes("services/user.ts") && d.to.includes("db/schema.ts"),
    );
    expect(userDep).toBeDefined();
  });
});
