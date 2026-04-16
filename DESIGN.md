# dep-diff — Design Document

> Inspired by the [awesome-design-md](https://github.com/VoltAgent/awesome-design-md) specification for open, readable design documents.

---

## Problem statement

Pull request reviews frequently get bogged down by dependency noise. When a contributor bumps ten packages, reviewers must manually diff `package.json`, understand which changes are breaking (major semver), and decide whether to scrutinize transitive effects. This is error-prone and slow.

**dep-diff** surfaces that information instantly, inline, with zero configuration.

---

## Goals

| Goal | Rationale |
|------|-----------|
| Zero config in happy path | `npx dep-diff` should just work inside any git repo |
| Zero runtime dependencies | Nothing to audit, nothing to break, nothing to install |
| Never fail CI | Exit 0 always — it's a reporter, not a gate |
| Composable output | `--format=json` enables downstream tooling |
| Human-first text output | ANSI colours, aligned columns, clear symbols |

## Non-goals

- Does not inspect `package-lock.json` or `yarn.lock` (transitive deps out of scope)
- Does not enforce semver policies (use `npm audit` or `publint` for that)
- Does not post GitHub comments itself (delegate to `actions/github-script`)

---

## Architecture

```
CLI args (process.argv)
        │
        ▼
   src/index.ts          ← entry point, arg parsing, orchestration
        │
   ┌────┴──────────────────────────────┐
   │                                   │
   ▼                                   ▼
src/git.ts                     (file mode: readLocalFile)
  getFileFromRef()
  detectDefaultBranch()
        │
        └──────────────┐
                       ▼
                 src/differ.ts         ← pure comparison logic
                  diffDependencies()
                  mergeDiffs()
                       │
                       ▼
                 src/semver.ts         ← version parsing + bump classification
                  parseSemver()
                  getBumpType()
                  sameVersion()
                       │
                       ▼
                 src/reporter.ts       ← rendering
                  renderText()
                  renderMarkdown()
                  renderJson()
```

### Data flow

1. Two `package.json` strings arrive (from git or filesystem).
2. Both are parsed into `PackageJson` objects.
3. `diffDependencies()` iterates the union of all package names and classifies each as added / removed / upgraded / downgraded.
4. `getBumpType()` compares major/minor/patch triplets and returns the bump category.
5. `render()` dispatches to the appropriate renderer.
6. Output is written to `stdout`; informational messages go to `stderr`.

---

## Key decisions

### Why pure ESM?
Node 20 ships native ESM. No transpile trick needed, no dual-mode complexity. Package consumers on modern Node get the same code they'd write today.

### Why no dependencies?
The semver parsing needed here is shallow (strip prefix, compare three integers). Pulling in `semver` or `compare-versions` would add supply-chain risk for a two-function problem. The tradeoff only matters for exotic version strings (git URLs, `workspace:*`) which are treated as opaque strings.

### Why exit 0 always?
dep-diff is a **reporter**, not a policy enforcer. Teams should add policies via branch protection rules or custom scripts that consume `--format=json`. Hard-failing on a major bump would block legitimate upgrades without context.

### Why stderr for the "Comparing..." message?
`stdout` is reserved for the diff output so that `--format=json | jq` pipelines work cleanly. Informational messages that aren't part of the payload go to `stderr`.

---

## Semver classification

| Scenario | Bump type |
|----------|-----------|
| `1.0.0` → `2.0.0` | `major` |
| `1.0.0` → `1.1.0` | `minor` |
| `1.0.0` → `1.0.1` | `patch` |
| `2.0.0` → `1.9.9` | `downgrade` |
| Non-parseable version | displayed as-is, no bump label |

Range prefixes (`^`, `~`, `>=`, `>`, `<=`, `<`) are stripped before parsing.

---

## Output formats

### `text` (default)

ANSI-coloured, column-aligned table. Designed for developer terminals and CI log viewers that support colour. Falls back gracefully in plain-text environments since the symbols (`+`, `-`, `~`) carry the signal independently.

### `markdown`

GitHub-flavoured Markdown tables. Intended to be posted as a PR comment via CI. Major bumps are bolded.

### `json`

Structured JSON with a `summary` object and four arrays (`added`, `removed`, `upgraded`, `downgraded`). Each entry carries `name`, `from`, `to`, `bump`, `isDev`. Suitable for custom dashboards, Slack bots, or policy scripts.

---

## Extension points

- **Monorepo support**: run `dep-diff --base=main packages/app/package.json packages/app/package.json` using file mode.
- **Lock file diffing**: a future `--deep` flag could parse `package-lock.json` for transitive changes.
- **Policy mode**: a `--fail-on=major` flag could exit non-zero, enabling opt-in CI gates.
- **Multiple package.json files**: glob support for monorepos could be added without changing the core diff logic.

---

## References

- [VoltAgent awesome-design-md](https://github.com/VoltAgent/awesome-design-md) — design document conventions
- [semver.org](https://semver.org/) — semantic versioning specification
- [GitHub Actions: expressions](https://docs.github.com/en/actions/learn-github-actions/expressions)
- [npm package.json spec](https://docs.npmjs.com/cli/v10/configuring-npm/package-json)
