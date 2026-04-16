import type { DependencyMap, DiffEntry, DiffResult } from "./types.js";
import { getBumpType, sameVersion } from "./semver.js";

/**
 * Compares two dependency maps and returns a structured diff.
 */
export function diffDependencies(
  base: DependencyMap,
  head: DependencyMap,
  isDev: boolean
): DiffResult {
  const result: DiffResult = {
    added: [],
    removed: [],
    upgraded: [],
    downgraded: [],
  };

  const allNames = new Set([...Object.keys(base), ...Object.keys(head)]);

  for (const name of allNames) {
    const fromVer = base[name] ?? null;
    const toVer = head[name] ?? null;

    if (fromVer === null && toVer !== null) {
      result.added.push({ name, from: null, to: toVer, bump: "added", isDev });
      continue;
    }

    if (fromVer !== null && toVer === null) {
      result.removed.push({ name, from: fromVer, to: null, bump: "removed", isDev });
      continue;
    }

    if (fromVer !== null && toVer !== null) {
      if (sameVersion(fromVer, toVer)) continue;

      const bump = getBumpType(fromVer, toVer);

      if (bump === "downgrade") {
        result.downgraded.push({ name, from: fromVer, to: toVer, bump: "downgrade", isDev });
      } else {
        result.upgraded.push({ name, from: fromVer, to: toVer, bump, isDev });
      }
    }
  }

  // Sort each category alphabetically
  for (const key of Object.keys(result) as (keyof DiffResult)[]) {
    result[key].sort((a, b) => a.name.localeCompare(b.name));
  }

  return result;
}

/**
 * Merges dependency and devDependency diff results.
 */
export function mergeDiffs(prod: DiffResult, dev: DiffResult): DiffResult {
  return {
    added: [...prod.added, ...dev.added],
    removed: [...prod.removed, ...dev.removed],
    upgraded: [...prod.upgraded, ...dev.upgraded],
    downgraded: [...prod.downgraded, ...dev.downgraded],
  };
}
