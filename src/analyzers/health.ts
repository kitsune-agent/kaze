import { readFileSafe, countLines } from "../utils/fs.js";
import type { FileEntry } from "../utils/fs.js";
import type { HealthSignals, DependencyEdge } from "../types.js";

const TODO_PATTERNS = /\b(TODO|FIXME|HACK|XXX|WORKAROUND|BUG)\b/i;
const LARGE_FILE_THRESHOLD = 300;

export function analyzeHealth(
  repoRoot: string,
  files: FileEntry[],
  deps: DependencyEdge[],
): HealthSignals {
  const todos: HealthSignals["todos"] = [];
  const largeFiles: HealthSignals["largeFiles"] = [];

  for (const file of files) {
    if (file.isDir) continue;

    const content = readFileSafe(file.absolute);
    if (!content) continue;

    const lines = content.split("\n");

    // Count lines for large file detection
    if (lines.length > LARGE_FILE_THRESHOLD) {
      largeFiles.push({ file: file.relative, lines: lines.length });
    }

    // Find TODOs/FIXMEs
    for (let i = 0; i < lines.length; i++) {
      const match = lines[i].match(TODO_PATTERNS);
      if (match) {
        // Extract the comment text
        const commentMatch = lines[i].match(
          /(?:\/\/|#|\/\*|\*)\s*((?:TODO|FIXME|HACK|XXX|WORKAROUND|BUG)\b.*?)(?:\*\/|\s*$)/i,
        );
        todos.push({
          file: file.relative,
          line: i + 1,
          text: commentMatch
            ? commentMatch[1].trim()
            : match[0],
        });
      }
    }
  }

  // Detect circular dependencies
  const circularDeps = findCircularDeps(deps);

  // Sort large files by line count descending
  largeFiles.sort((a, b) => b.lines - a.lines);

  return { todos, largeFiles, circularDeps };
}

function findCircularDeps(edges: DependencyEdge[]): string[][] {
  // Build adjacency list
  const graph = new Map<string, Set<string>>();
  for (const edge of edges) {
    if (!graph.has(edge.from)) graph.set(edge.from, new Set());
    graph.get(edge.from)!.add(edge.to);
  }

  const cycles: string[][] = [];
  const visited = new Set<string>();
  const inStack = new Set<string>();

  function dfs(node: string, path: string[]) {
    if (inStack.has(node)) {
      // Found cycle — extract it
      const cycleStart = path.indexOf(node);
      if (cycleStart !== -1) {
        cycles.push(path.slice(cycleStart).concat(node));
      }
      return;
    }
    if (visited.has(node)) return;

    visited.add(node);
    inStack.add(node);
    path.push(node);

    const neighbors = graph.get(node);
    if (neighbors) {
      for (const neighbor of neighbors) {
        dfs(neighbor, [...path]);
      }
    }

    inStack.delete(node);
  }

  for (const node of graph.keys()) {
    if (!visited.has(node)) {
      dfs(node, []);
    }
  }

  return cycles;
}
