export interface KazeOptions {
  path: string;
  format: "md" | "json";
  depth: "shallow" | "deep";
  output?: string;
  ignore: string[];
  noGit: boolean;
}

export interface StackInfo {
  language: string;
  framework?: string;
  runtime?: string;
  packageManager?: string;
  buildTool?: string;
  testFramework?: string;
}

export interface EntryPoint {
  file: string;
  description: string;
}

export interface ModuleEntry {
  path: string;
  annotation: string;
  children?: ModuleEntry[];
}

export interface DependencyEdge {
  from: string;
  to: string;
}

export interface ApiEndpoint {
  method: string;
  path: string;
  handler: string;
}

export interface SchemaTable {
  name: string;
  columns: SchemaColumn[];
}

export interface SchemaColumn {
  name: string;
  type: string;
  notes: string;
}

export interface ConfigVar {
  name: string;
  source: string;
  default?: string;
}

export interface TestInfo {
  framework?: string;
  testFiles: number;
  patterns: string[];
  areas: string[];
}

export interface BuildInfo {
  buildCommand?: string;
  dockerfile?: boolean;
  ci?: string;
  deployScripts: string[];
}

export interface HealthSignals {
  todos: { file: string; line: number; text: string }[];
  largeFiles: { file: string; lines: number }[];
  circularDeps: string[][];
}

export interface AnalysisResult {
  projectName: string;
  scanDate: string;
  stack: StackInfo;
  entryPoints: EntryPoint[];
  moduleMap: ModuleEntry[];
  dependencies: DependencyEdge[];
  api: ApiEndpoint[];
  schema: SchemaTable[];
  config: ConfigVar[];
  tests: TestInfo;
  build: BuildInfo;
  health: HealthSignals;
}
