export type BumpType = "patch" | "minor" | "major" | "downgrade" | "unknown";

export interface DependencyMap {
  [packageName: string]: string;
}

export interface PackageJson {
  dependencies?: DependencyMap;
  devDependencies?: DependencyMap;
}

export interface DiffEntry {
  name: string;
  from: string | null;
  to: string | null;
  bump: BumpType | "added" | "removed";
  isDev: boolean;
}

export interface DiffResult {
  added: DiffEntry[];
  removed: DiffEntry[];
  upgraded: DiffEntry[];
  downgraded: DiffEntry[];
}

export type OutputFormat = "text" | "markdown" | "json";

export interface CliOptions {
  includeDev: boolean;
  format: OutputFormat;
  baseFile?: string;
  headFile?: string;
  baseBranch: string;
}
