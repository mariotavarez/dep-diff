# dep-diff

**dep-diff** shows a structured diff of npm dependencies between two branches or commits. It tells reviewers exactly what was added, removed, upgraded, or downgraded before they approve a PR — no more hunting through lock-file noise.

<p align="center">
  <img src=".github/demo.svg" alt="dep-diff demo" />
</p>

---

## Features

- Compares `package.json` files between branches or directly as files
- Shows: **added**, **removed**, **upgraded** (with semver bump type), **downgraded**
- Highlights **major version upgrades** as warnings
- `--include-dev` to include `devDependencies`
- `--format=markdown` for GitHub PR comment tables
- `--format=json` for machine consumption
- Exit 0 always — informational, never breaks CI
- Zero runtime dependencies, pure ESM

---

## Quick start

```bash
# Inside any git repo — compares HEAD package.json against main
npx dep-diff

# Include devDependencies
npx dep-diff --include-dev

# Markdown output (great for PR comments)
npx dep-diff --format=markdown

# Compare against a different base branch
npx dep-diff --base=develop

# Compare two files directly
npx dep-diff old/package.json new/package.json
```

---

## Sample output

### Terminal (default)

```
Comparing main..HEAD package.json...

✨ Added (2)
  + @tanstack/react-query              —            → 5.28.0
  + zod                                —            → 3.22.4

⬆️  Upgraded (3)
  ~ react                              18.2.0       → 19.0.0       major ⚠️
  ~ typescript                         5.3.0        → 5.7.0        minor
  ~ vite                               5.0.0        → 6.2.0        major ⚠️

🗑️  Removed (1)
  - axios                              1.6.0        → —

6 packages changed, 2 major upgrades — review carefully.
```

### Markdown (`--format=markdown`)

```markdown
## Dependency Diff

### ✨ Added (2)

| Package | Version |
| ------- | ------- |
| `@tanstack/react-query` | `5.28.0` |
| `zod` | `3.22.4` |

### ⬆️ Upgraded (3)

| Package | From | To | Bump |
| ------- | ---- | -- | ---- |
| `react` | `18.2.0` | `19.0.0` | **major ⚠️** |
| `typescript` | `5.3.0` | `5.7.0` | minor |
| `vite` | `5.0.0` | `6.2.0` | **major ⚠️** |

### 🗑️ Removed (1)

| Package | Was |
| ------- | --- |
| `axios` | `1.6.0` |

---
**6 packages changed** · **2 major upgrades — review carefully** ⚠️
```

### JSON (`--format=json`)

```json
{
  "summary": {
    "added": 2,
    "removed": 1,
    "upgraded": 3,
    "downgraded": 0,
    "total": 6,
    "majorUpgrades": 2
  },
  "added": [...],
  "removed": [...],
  "upgraded": [...],
  "downgraded": [...]
}
```

---

## GitHub Actions

### Post dep-diff as a PR comment

```yaml
# .github/workflows/dep-diff.yml
name: Dependency Diff

on:
  pull_request:
    paths:
      - 'package.json'

jobs:
  dep-diff:
    runs-on: ubuntu-latest
    permissions:
      pull-requests: write
      contents: read

    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0          # full history so we can access base branch

      - uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Run dep-diff
        id: diff
        run: |
          OUTPUT=$(npx dep-diff --include-dev --format=markdown --base=${{ github.base_ref }})
          echo "result<<EOF" >> $GITHUB_OUTPUT
          echo "$OUTPUT" >> $GITHUB_OUTPUT
          echo "EOF" >> $GITHUB_OUTPUT

      - name: Post PR comment
        uses: actions/github-script@v7
        with:
          script: |
            const body = `${{ steps.diff.outputs.result }}`;
            await github.rest.issues.createComment({
              issue_number: context.issue.number,
              owner: context.repo.owner,
              repo: context.repo.repo,
              body,
            });
```

### Just print to CI logs (no comment)

```yaml
- name: dep-diff
  run: npx dep-diff --include-dev --base=${{ github.base_ref }}
```

---

## CLI reference

```
dep-diff [options] [base.json head.json]

Options:
  --include-dev         Include devDependencies
  --format=<fmt>        text (default) | markdown | json
  --base=<branch>       Base branch/ref (default: main)
  -h, --help            Print help
```

---

## How it works

1. **Git mode** (no file args): reads `package.json` from the current working tree and the target base branch via `git show`.
2. **File mode** (two paths provided): reads both files directly — useful for custom pipelines.
3. Semver versions are parsed naively (strips `^`, `~`, range prefixes) for bump classification.
4. Non-semver versions (e.g. `workspace:*`, `latest`, git URLs) are preserved in output without bump classification.

---

## License

MIT
