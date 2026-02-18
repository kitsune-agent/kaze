#!/usr/bin/env node

import * as fs from "node:fs";
import * as path from "node:path";
import { scan } from "./scanner.js";
import type { KazeOptions } from "./types.js";

const VERSION = "0.1.0";

const HELP = `
kaze (風) — Instant codebase architecture scanner

Usage:
  kaze [path]                    Analyze repo at path (default: cwd)
  kaze --output ARCHITECTURE.md  Write to file instead of stdout
  kaze --format json             JSON output for machine consumption
  kaze --format md               Markdown output (default)
  kaze --depth shallow           Quick scan (stack + entries + module map)
  kaze --depth deep              Full analysis (default)
  kaze --ignore pattern          Additional ignore patterns
  kaze --no-git                  Analyze without git features
  kaze --version                 Show version
  kaze --help                    Show help

Examples:
  kaze                           Scan current directory
  kaze ./my-project              Scan specific directory
  kaze --output ARCHITECTURE.md  Save to file
  kaze --format json | jq        Pipe JSON to jq
  kaze --depth shallow           Quick overview only
`.trim();

function parseArgs(args: string[]): KazeOptions & { showHelp: boolean; showVersion: boolean } {
  const options: KazeOptions & { showHelp: boolean; showVersion: boolean } = {
    path: ".",
    format: "md",
    depth: "deep",
    ignore: [],
    noGit: false,
    showHelp: false,
    showVersion: false,
  };

  let i = 0;
  while (i < args.length) {
    const arg = args[i];

    switch (arg) {
      case "--help":
      case "-h":
        options.showHelp = true;
        break;
      case "--version":
      case "-v":
        options.showVersion = true;
        break;
      case "--output":
      case "-o":
        i++;
        options.output = args[i];
        break;
      case "--format":
      case "-f":
        i++;
        if (args[i] === "json" || args[i] === "md") {
          options.format = args[i] as "md" | "json";
        } else {
          console.error(`Unknown format: ${args[i]}. Use "md" or "json".`);
          process.exit(1);
        }
        break;
      case "--depth":
      case "-d":
        i++;
        if (args[i] === "shallow" || args[i] === "deep") {
          options.depth = args[i] as "shallow" | "deep";
        } else {
          console.error(
            `Unknown depth: ${args[i]}. Use "shallow" or "deep".`,
          );
          process.exit(1);
        }
        break;
      case "--ignore":
        i++;
        options.ignore.push(args[i]);
        break;
      case "--no-git":
        options.noGit = true;
        break;
      default:
        if (arg.startsWith("-")) {
          console.error(`Unknown option: ${arg}`);
          console.error('Run "kaze --help" for usage.');
          process.exit(1);
        }
        options.path = arg;
    }

    i++;
  }

  return options;
}

function main() {
  const args = process.argv.slice(2);
  const options = parseArgs(args);

  if (options.showHelp) {
    console.log(HELP);
    process.exit(0);
  }

  if (options.showVersion) {
    console.log(`kaze v${VERSION}`);
    process.exit(0);
  }

  // Validate path
  const resolvedPath = path.resolve(options.path);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`Error: Path does not exist: ${resolvedPath}`);
    process.exit(1);
  }
  if (!fs.statSync(resolvedPath).isDirectory()) {
    console.error(`Error: Path is not a directory: ${resolvedPath}`);
    process.exit(1);
  }

  const output = scan(options);

  if (options.output) {
    const outputPath = path.resolve(options.output);
    fs.writeFileSync(outputPath, output, "utf-8");
    console.error(`Written to ${outputPath}`);
  } else {
    process.stdout.write(output);
  }
}

main();
