import type { BumpType } from "./types.js";

/**
 * Strips semver range prefixes (^, ~, >=, etc.) to get a clean version string.
 */
export function stripRange(version: string): string {
  return version.replace(/^[^0-9]*/, "").trim();
}

/**
 * Parses a semver string into [major, minor, patch] numeric tuple.
 * Returns [0, 0, 0] if unparseable (e.g. "workspace:*", "latest").
 */
export function parseSemver(version: string): [number, number, number] {
  const clean = stripRange(version);
  const match = clean.match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!match) return [0, 0, 0];
  return [parseInt(match[1], 10), parseInt(match[2], 10), parseInt(match[3], 10)];
}

/**
 * Determines the bump type between two version strings.
 */
export function getBumpType(from: string, to: string): BumpType {
  const [fMaj, fMin, fPat] = parseSemver(from);
  const [tMaj, tMin, tPat] = parseSemver(to);

  if (tMaj > fMaj) return "major";
  if (tMaj < fMaj) return "downgrade";
  if (tMin > fMin) return "minor";
  if (tMin < fMin) return "downgrade";
  if (tPat > fPat) return "patch";
  if (tPat < fPat) return "downgrade";
  return "patch"; // same version, no-op bump
}

/**
 * Returns true if the two semver strings resolve to the same version.
 */
export function sameVersion(a: string, b: string): boolean {
  const [aMaj, aMin, aPat] = parseSemver(a);
  const [bMaj, bMin, bPat] = parseSemver(b);
  return aMaj === bMaj && aMin === bMin && aPat === bPat;
}
