import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

/**
 * Retrieves the content of a file from a given git ref (branch or commit).
 * Returns null if the file does not exist in that ref.
 */
export function getFileFromRef(ref: string, filePath: string): string | null {
  try {
    const content = execSync(`git show "${ref}:${filePath}"`, {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    return content;
  } catch {
    return null;
  }
}

/**
 * Reads a file from the local filesystem synchronously.
 */
export function readLocalFile(filePath: string): string | null {
  try {
    return readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}

/**
 * Checks whether the current working directory is inside a git repository.
 */
export function isGitRepo(): boolean {
  try {
    execSync("git rev-parse --git-dir", {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns the default branch name (tries "main", then "master", then "origin/HEAD").
 */
export function detectDefaultBranch(): string {
  const candidates = ["main", "master"];
  for (const branch of candidates) {
    try {
      execSync(`git rev-parse --verify "${branch}"`, {
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      });
      return branch;
    } catch {
      // not found, try next
    }
  }
  // Fall back to origin/HEAD
  try {
    const ref = execSync("git symbolic-ref refs/remotes/origin/HEAD", {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();
    return ref.replace("refs/remotes/origin/", "");
  } catch {
    return "main";
  }
}
