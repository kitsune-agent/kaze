import * as path from "node:path";
import { readJsonSafe, readFileSafe, fileExists } from "../utils/fs.js";
import type { FileEntry } from "../utils/fs.js";
import type { BuildInfo, StackInfo } from "../types.js";

export function analyzeBuild(
  repoRoot: string,
  files: FileEntry[],
  stack: StackInfo,
): BuildInfo {
  const result: BuildInfo = {
    deployScripts: [],
  };

  // Detect build command
  const packageJson = readJsonSafe(path.join(repoRoot, "package.json"));
  if (packageJson?.scripts?.build) {
    result.buildCommand = packageJson.scripts.build;
  }

  // Check for Makefile
  if (fileExists(path.join(repoRoot, "Makefile"))) {
    if (!result.buildCommand) {
      result.buildCommand = "make";
    }
  }

  // Check for Dockerfile
  result.dockerfile = files.some(
    (f) =>
      !f.isDir &&
      (path.basename(f.relative) === "Dockerfile" ||
        path.basename(f.relative).startsWith("Dockerfile.")),
  );

  // Check for CI config
  result.ci = detectCI(files);

  // Check for deploy scripts
  for (const file of files) {
    if (file.isDir) continue;
    const name = path.basename(file.relative).toLowerCase();
    if (
      name.includes("deploy") ||
      name === "procfile" ||
      name === "vercel.json" ||
      name === "netlify.toml" ||
      name === "fly.toml" ||
      name === "railway.json" ||
      name === "render.yaml" ||
      name === "app.yaml" ||
      name === "serverless.yml" ||
      name === "serverless.yaml"
    ) {
      result.deployScripts.push(file.relative);
    }
  }

  return result;
}

function detectCI(files: FileEntry[]): string | undefined {
  for (const file of files) {
    if (file.isDir) continue;
    const rel = file.relative;

    if (rel.startsWith(".github/workflows/")) return `.github/workflows/ (GitHub Actions)`;
    if (rel === ".gitlab-ci.yml") return ".gitlab-ci.yml (GitLab CI)";
    if (rel === ".circleci/config.yml") return ".circleci/config.yml (CircleCI)";
    if (rel === "Jenkinsfile") return "Jenkinsfile (Jenkins)";
    if (rel === ".travis.yml") return ".travis.yml (Travis CI)";
    if (rel === "azure-pipelines.yml") return "azure-pipelines.yml (Azure)";
    if (rel === "bitbucket-pipelines.yml")
      return "bitbucket-pipelines.yml (Bitbucket)";
    if (rel === ".buildkite/pipeline.yml")
      return ".buildkite/ (Buildkite)";
  }
  return undefined;
}
