import * as path from "node:path";
import { readFileSafe } from "../utils/fs.js";
import type { FileEntry } from "../utils/fs.js";
import type { SchemaTable, SchemaColumn, StackInfo } from "../types.js";

export function analyzeSchema(
  repoRoot: string,
  files: FileEntry[],
  stack: StackInfo,
): SchemaTable[] {
  const tables: SchemaTable[] = [];

  // Look for schema files
  for (const file of files) {
    if (file.isDir) continue;

    const name = path.basename(file.relative).toLowerCase();
    const content = readFileSafe(file.absolute);
    if (!content) continue;

    // Prisma schema
    if (name === "schema.prisma" || file.relative.endsWith(".prisma")) {
      tables.push(...parsePrismaSchema(content));
      continue;
    }

    // Drizzle schema (TypeScript)
    if (
      (name.includes("schema") || name.includes("table")) &&
      (name.endsWith(".ts") || name.endsWith(".js"))
    ) {
      const drizzleTables = parseDrizzleSchema(content);
      if (drizzleTables.length > 0) {
        tables.push(...drizzleTables);
        continue;
      }
    }

    // SQLAlchemy models
    if (
      name.endsWith(".py") &&
      (name.includes("model") || name.includes("schema") ||
       file.relative.includes("models/") || file.relative.includes("model/"))
    ) {
      tables.push(...parseSqlAlchemyModels(content));
    }
  }

  return tables;
}

function parsePrismaSchema(content: string): SchemaTable[] {
  const tables: SchemaTable[] = [];
  const modelRegex = /model\s+(\w+)\s*\{([^}]+)\}/g;

  let match: RegExpExecArray | null;
  while ((match = modelRegex.exec(content)) !== null) {
    const name = match[1];
    const body = match[2];
    const columns: SchemaColumn[] = [];

    for (const line of body.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("@@"))
        continue;

      const fieldMatch = trimmed.match(
        /^(\w+)\s+(\w+)(\[\])?\s*(.*?)$/,
      );
      if (fieldMatch) {
        const notes: string[] = [];
        const attrs = fieldMatch[4];
        if (attrs.includes("@id")) notes.push("PK");
        if (attrs.includes("@unique")) notes.push("unique");
        if (attrs.includes("@default")) {
          const defMatch = attrs.match(/@default\(([^)]+)\)/);
          if (defMatch) notes.push(`default: ${defMatch[1]}`);
        }
        if (attrs.includes("?")) notes.push("nullable");
        if (fieldMatch[3]) notes.push("array");

        columns.push({
          name: fieldMatch[1],
          type: fieldMatch[2] + (fieldMatch[3] || ""),
          notes: notes.join(", "),
        });
      }
    }

    if (columns.length > 0) {
      tables.push({ name, columns });
    }
  }

  return tables;
}

function parseDrizzleSchema(content: string): SchemaTable[] {
  const tables: SchemaTable[] = [];

  // Match pgTable, mysqlTable, sqliteTable patterns
  const tableRegex =
    /(?:export\s+const\s+(\w+)\s*=\s*)?(?:pgTable|mysqlTable|sqliteTable)\s*\(\s*['"](\w+)['"]\s*,\s*\{([^}]+)\}/g;

  let match: RegExpExecArray | null;
  while ((match = tableRegex.exec(content)) !== null) {
    const tableName = match[2] || match[1];
    const body = match[3];
    const columns: SchemaColumn[] = [];

    // Parse column definitions like: id: serial("id").primaryKey()
    const colRegex =
      /(\w+)\s*:\s*(serial|integer|text|varchar|boolean|timestamp|uuid|bigint|real|json|jsonb|decimal|numeric|smallint|char|date|time)\s*\(/g;
    let colMatch: RegExpExecArray | null;
    while ((colMatch = colRegex.exec(body)) !== null) {
      const colName = colMatch[1];
      const colType = colMatch[2];

      // Look for chain methods
      const afterCol = body.slice(colMatch.index);
      const notes: string[] = [];
      if (afterCol.includes(".primaryKey()")) notes.push("PK");
      if (afterCol.includes(".unique()")) notes.push("unique");
      if (afterCol.includes(".notNull()")) notes.push("not null");
      if (afterCol.includes(".default(")) {
        const defMatch = afterCol.match(/\.default\(([^)]+)\)/);
        if (defMatch) notes.push(`default: ${defMatch[1]}`);
      }

      columns.push({
        name: colName,
        type: colType,
        notes: notes.join(", "),
      });
    }

    if (columns.length > 0) {
      tables.push({ name: tableName, columns });
    }
  }

  return tables;
}

function parseSqlAlchemyModels(content: string): SchemaTable[] {
  const tables: SchemaTable[] = [];

  // Match class definitions that inherit from Base or Model
  const classRegex =
    /class\s+(\w+)\s*\([^)]*(?:Base|Model|db\.Model)[^)]*\):\s*\n([\s\S]*?)(?=\nclass\s|\n[^\s]|$)/g;

  let match: RegExpExecArray | null;
  while ((match = classRegex.exec(content)) !== null) {
    const className = match[1];
    const body = match[2];
    const columns: SchemaColumn[] = [];

    // Check for __tablename__
    const tableNameMatch = body.match(
      /__tablename__\s*=\s*['"](\w+)['"]/,
    );
    const tableName = tableNameMatch ? tableNameMatch[1] : className.toLowerCase();

    // Parse Column definitions
    const colRegex =
      /(\w+)\s*=\s*(?:db\.)?Column\s*\(\s*(?:db\.)?([\w.]+)(?:\([^)]*\))?\s*(?:,\s*([^)]+))?\)/g;
    let colMatch: RegExpExecArray | null;
    while ((colMatch = colRegex.exec(body)) !== null) {
      const colName = colMatch[1];
      const colType = colMatch[2];
      const extras = colMatch[3] || "";

      const notes: string[] = [];
      if (extras.includes("primary_key=True")) notes.push("PK");
      if (extras.includes("unique=True")) notes.push("unique");
      if (extras.includes("nullable=False")) notes.push("not null");
      if (extras.includes("default=")) {
        const defMatch = extras.match(/default=([^,)]+)/);
        if (defMatch) notes.push(`default: ${defMatch[1].trim()}`);
      }

      columns.push({
        name: colName,
        type: colType,
        notes: notes.join(", "),
      });
    }

    if (columns.length > 0) {
      tables.push({ name: tableName, columns });
    }
  }

  return tables;
}
