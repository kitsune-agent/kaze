# 風 kaze

Instant codebase architecture from static analysis. No AI, no API keys, no network.

Point it at any repo. Get a structured `ARCHITECTURE.md` in seconds.

## The Problem

Every AI coding agent starts each session reading dozens of files to understand a codebase. Humans face the same friction when onboarding. There's no standard way to generate a comprehensive architecture overview without deep familiarity.

## What It Does

kaze scans a repository and generates a structured document covering:

- **Tech Stack** — language, framework, package manager, build tools, runtime
- **Entry Points** — main files, CLI entries, server bootstrap
- **Module Map** — directory tree with purpose annotations
- **Dependency Graph** — internal module imports
- **API Surface** — REST routes and endpoints
- **Database Schema** — from ORM files (Prisma, Drizzle, SQLAlchemy)
- **Config Surface** — environment variables and config files
- **Test Coverage Shape** — test locations, framework, coverage areas
- **Build & Deploy** — Dockerfile, CI config, deploy scripts
- **Health Signals** — TODOs, large files, circular dependencies

## Quick Start

```sh
npm i -g kaze-cli
kaze
```

Output:

```
# 風 Architecture: my-project

## Tech Stack
| Component | Value |
|-----------|-------|
| Language | TypeScript |
| Framework | Hono |
| Runtime | Node.js |
| Package Manager | npm |

## Entry Points
- src/index.ts — HTTP server bootstrap (port 3000)

## Module Map
  src/
    routes/api.ts    — REST API routes
    services/user.ts — User business logic
    db/schema.ts     — Drizzle schema (2 tables)

## API Surface
| Method | Path       | Handler          |
|--------|------------|------------------|
| GET    | /users     | routes/api.ts:6  |
| POST   | /users     | routes/api.ts:11 |

## Database Schema
### users
| Column | Type    | Notes  |
|--------|---------|--------|
| id     | serial  | PK     |
| email  | varchar | unique |

...
```

## Usage

```sh
kaze [path]                    # Analyze repo (default: cwd)
kaze --output ARCHITECTURE.md  # Write to file
kaze --format json             # JSON for machine consumption
kaze --format md               # Markdown (default)
kaze --depth shallow           # Quick scan: stack + entries + modules only
kaze --depth deep              # Full analysis (default)
kaze --ignore pattern          # Additional ignore patterns
kaze --no-git                  # Skip git-specific features
kaze --version                 # Version
kaze --help                    # Help
```

### Pipe to AI agents

```sh
kaze --format json | your-agent-tool
kaze > ARCHITECTURE.md && cat ARCHITECTURE.md | llm "summarize this codebase"
```

## Supported Languages

| Language | Stack Detection | Import Analysis | Route Detection | Schema Extraction |
|----------|:-:|:-:|:-:|:-:|
| TypeScript/JavaScript | ✓ | ✓ | ✓ | ✓ (Drizzle, Prisma) |
| Python | ✓ | ✓ | ✓ (FastAPI, Flask, Django) | ✓ (SQLAlchemy) |
| Rust | ✓ | — | — | — |
| Go | ✓ | — | — | — |

## Philosophy

- **Deterministic** — same repo, same output. No randomness, no AI
- **Zero runtime dependencies** — only Node.js built-ins. Installs in seconds
- **Offline** — no network requests, no API keys, no telemetry
- **Fast** — completes in under 5 seconds for repos up to 50K LOC
- **Static analysis only** — never executes your code

## Part of the kitsune-agent family

kaze is part of a suite of developer tools:

- [hachi](https://github.com/kitsune-agent/hachi) — AI-native task runner
- [shinobi](https://github.com/kitsune-agent/shinobi) — Stealth code review agent
- [drift](https://github.com/kitsune-agent/drift) — Semantic code search
- [chronicle](https://github.com/kitsune-agent/chronicle) — Automated changelogs

## License

MIT
