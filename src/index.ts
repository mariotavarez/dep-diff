#!/usr/bin/env node
/**
 * dep-diff — Show a structured diff of npm dependencies between two branches/commits.
 *
 * Usage:
 *   npx dep-diff                        # compare HEAD vs main
 *   npx dep-diff base.json head.json    # compare two files
 *   npx dep-diff --include-dev          # include devDependencies
 *   npx dep-diff --format=markdown      # GitHub PR comment tables
 *   npx dep-diff --format=json          # machine-readable JSON
 */

import type { CliOptions, DependencyMap, OutputFormat, PackageJson } from "./types.js";
import { diffDependencies, mergeDiffs } from "./differ.js";
import { getFileFromRef, isGitRepo, readLocalFile, detectDefaultBranch } from "./git.js";
import { render } from "./reporter.js";

// ─── Arg parsing ─────────────────────────────────────────────────────────────

function parseArgs(argv: string[]): CliOptions {
  const args = argv.slice(2); // remove "node" and script path

  let includeDev = false;
  let format: OutputFormat = "text";
  let baseBranch = "";
  const positional: string[] = [];

  for (const arg of args) {
    if (arg === "--include-dev") {
      includeDev = true;
    } else if (arg.startsWith("--format=")) {
      const val = arg.split("=")[1];
      if (val === "markdown" || val === "json" || val === "text") {
        format = val;
      } else {
        console.error(`Unknown format "${val}". Valid values: text, markdown, json`);
        process.exit(1);
      }
    } else if (arg.startsWith("--base=")) {
      baseBranch = arg.split("=")[1];
    } else if (arg === "--help" || arg === "-h") {
      printHelp();
      process.exit(0);
    } else if (!arg.startsWith("-")) {
      positional.push(arg);
    } else {
      console.error(`Unknown flag: ${arg}`);
      printHelp();
      process.exit(1);
    }
  }

  return {
    includeDev,
    format,
    baseBranch,
    baseFile: positional[0],
    headFile: positional[1],
  };
}

function printHelp(): void {
  console.log(`
dep-diff — Show a structured diff of npm dependencies between branches or files.

USAGE
  npx dep-diff [options]                  Compare HEAD vs base branch (git mode)
  npx dep-diff <base.json> <head.json>    Compare two package.json files directly

OPTIONS
  --include-dev         Include devDependencies in the diff
  --format=<fmt>        Output format: text (default), markdown, json
  --base=<branch>       Base branch/commit to compare against (default: main)
  -h, --help            Show this help message

EXAMPLES
  npx dep-diff
  npx dep-diff --include-dev --format=markdown
  npx dep-diff base.json head.json --format=json
  npx dep-diff --base=develop --include-dev
`);
}

// ─── Package.json loading ─────────────────────────────────────────────────────

function parsePackageJson(content: string, label: string): PackageJson {
  try {
    return JSON.parse(content) as PackageJson;
  } catch (err) {
    console.error(`Failed to parse ${label}: ${(err as Error).message}`);
    process.exit(1);
  }
}

function getDeps(pkg: PackageJson): DependencyMap {
  return { ...(pkg.dependencies ?? {}) };
}

function getDevDeps(pkg: PackageJson): DependencyMap {
  return { ...(pkg.devDependencies ?? {}) };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const opts = parseArgs(process.argv);

  let baseContent: string | null = null;
  let headContent: string | null = null;

  // ── File-comparison mode ──
  if (opts.baseFile && opts.headFile) {
    baseContent = readLocalFile(opts.baseFile);
    if (!baseContent) {
      console.error(`Cannot read base file: ${opts.baseFile}`);
      process.exit(1);
    }
    headContent = readLocalFile(opts.headFile);
    if (!headContent) {
      console.error(`Cannot read head file: ${opts.headFile}`);
      process.exit(1);
    }
  } else {
    // ── Git mode ──
    if (!isGitRepo()) {
      console.error("Not inside a git repository. Either run inside a git repo or provide two file paths.");
      process.exit(1);
    }

    const baseBranch = opts.baseBranch || detectDefaultBranch();
    const packagePath = "package.json";

    if (opts.format === "text") {
      console.error(`Comparing ${baseBranch}..HEAD package.json...\n`);
    }

    baseContent = getFileFromRef(baseBranch, packagePath);
    if (!baseContent) {
      console.error(`Could not read package.json from branch "${baseBranch}". Is it pushed/accessible?`);
      process.exit(1);
    }

    headContent = readLocalFile(packagePath);
    if (!headContent) {
      console.error("Could not read package.json in working directory.");
      process.exit(1);
    }
  }

  const basePkg = parsePackageJson(baseContent, "base package.json");
  const headPkg = parsePackageJson(headContent, "head package.json");

  // Diff production deps
  const prodDiff = diffDependencies(getDeps(basePkg), getDeps(headPkg), false);

  let finalDiff = prodDiff;

  if (opts.includeDev) {
    const devDiff = diffDependencies(getDevDeps(basePkg), getDevDeps(headPkg), true);
    finalDiff = mergeDiffs(prodDiff, devDiff);
  }

  const output = render(finalDiff, opts.format);
  process.stdout.write(output);

  // Always exit 0 — this is an informational tool
  process.exit(0);
}

main().catch((err: unknown) => {
  console.error("Unexpected error:", err);
  process.exit(1);
});
