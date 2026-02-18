import { describe, it, expect } from "vitest";
import {
  extractImports,
  extractRoutes,
  extractEnvVars,
  detectLanguage,
} from "../src/utils/patterns.js";

describe("extractImports", () => {
  it("extracts TypeScript imports", () => {
    const code = `
import { Hono } from "hono";
import { getUsers } from "../services/user.js";
import type { User } from "../types.js";
const config = require("./config");
    `;
    const imports = extractImports(code, "typescript");
    expect(imports.length).toBe(4);

    const sources = imports.map((i) => i.source);
    expect(sources).toContain("hono");
    expect(sources).toContain("../services/user.js");
    expect(sources).toContain("../types.js");
    expect(sources).toContain("./config");

    const relative = imports.filter((i) => i.isRelative);
    expect(relative.length).toBe(3);
  });

  it("extracts Python imports", () => {
    const code = `
from fastapi import FastAPI
from app.routes import users
import os
import json
    `;
    const imports = extractImports(code, "python");
    expect(imports.length).toBe(4);

    const sources = imports.map((i) => i.source);
    expect(sources).toContain("fastapi");
    expect(sources).toContain("app.routes");
    expect(sources).toContain("os");
  });
});

describe("extractRoutes", () => {
  it("extracts Express/Hono routes", () => {
    const code = `
router.get("/users", handler);
router.post("/users", handler);
app.get("/health", handler);
    `;
    const routes = extractRoutes(code, "typescript");
    expect(routes.length).toBe(3);
    expect(routes[0].method).toBe("GET");
    expect(routes[0].path).toBe("/users");
    expect(routes[1].method).toBe("POST");
  });

  it("does not extract routes from comments", () => {
    const code = `
// app.get("/path", ...) or router.get("/path", ...)
/* router.post("/other") */
router.get("/real", handler);
    `;
    const routes = extractRoutes(code, "typescript");
    expect(routes.length).toBe(1);
    expect(routes[0].path).toBe("/real");
  });

  it("extracts Python FastAPI routes", () => {
    const code = `
@router.get("/users")
def list_users():
    pass

@router.post("/users")
def create_user():
    pass
    `;
    const routes = extractRoutes(code, "python");
    expect(routes.length).toBe(2);
    expect(routes[0].method).toBe("GET");
    expect(routes[0].path).toBe("/users");
  });
});

describe("extractEnvVars", () => {
  it("extracts Node.js env vars", () => {
    const code = `
const port = process.env.PORT || 3000;
const dbUrl = process.env.DATABASE_URL;
const secret = process.env["API_SECRET"];
    `;
    const vars = extractEnvVars(code);
    expect(vars.length).toBe(3);

    const names = vars.map((v) => v.name);
    expect(names).toContain("PORT");
    expect(names).toContain("DATABASE_URL");
    expect(names).toContain("API_SECRET");
  });

  it("extracts Python env vars", () => {
    const code = `
host = os.environ.get("HOST", "0.0.0.0")
port = os.environ["PORT"]
secret = os.getenv("SECRET", "dev")
    `;
    const vars = extractEnvVars(code);
    expect(vars.length).toBe(3);

    const names = vars.map((v) => v.name);
    expect(names).toContain("HOST");
    expect(names).toContain("PORT");
    expect(names).toContain("SECRET");

    const hostVar = vars.find((v) => v.name === "HOST");
    expect(hostVar?.default).toBe("0.0.0.0");
  });
});

describe("detectLanguage", () => {
  it("detects TypeScript", () => {
    expect(detectLanguage("file.ts")).toBe("typescript");
    expect(detectLanguage("file.tsx")).toBe("typescript");
  });

  it("detects JavaScript", () => {
    expect(detectLanguage("file.js")).toBe("javascript");
    expect(detectLanguage("file.mjs")).toBe("javascript");
  });

  it("detects Python", () => {
    expect(detectLanguage("file.py")).toBe("python");
  });

  it("returns null for unknown", () => {
    expect(detectLanguage("file.rb")).toBeNull();
    expect(detectLanguage("file.md")).toBeNull();
  });
});
