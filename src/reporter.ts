import type { DiffEntry, DiffResult, OutputFormat } from "./types.js";

// ─── ANSI colours ────────────────────────────────────────────────────────────
const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
  dim: "\x1b[2m",
};

function col(s: string, colour: string): string {
  return `${colour}${s}${c.reset}`;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function ver(v: string | null): string {
  return v ?? "—";
}

function bumpLabel(entry: DiffEntry): string {
  switch (entry.bump) {
    case "major":
      return "major ⚠️";
    case "minor":
      return "minor";
    case "patch":
      return "patch";
    case "downgrade":
      return "downgrade ⚠️";
    default:
      return "";
  }
}

function bumpLabelAnsi(entry: DiffEntry): string {
  switch (entry.bump) {
    case "major":
      return col("major ⚠️", c.yellow);
    case "minor":
      return col("minor", c.blue);
    case "patch":
      return col("patch", c.dim);
    case "downgrade":
      return col("downgrade ⚠️", c.red);
    default:
      return "";
  }
}

function pad(s: string, len: number): string {
  // account for ANSI escape codes adding invisible chars
  const visible = s.replace(/\x1b\[[0-9;]*m/g, "");
  return s + " ".repeat(Math.max(0, len - visible.length));
}

function totalChanges(diff: DiffResult): number {
  return (
    diff.added.length +
    diff.removed.length +
    diff.upgraded.length +
    diff.downgraded.length
  );
}

function majorCount(diff: DiffResult): number {
  return diff.upgraded.filter((e) => e.bump === "major").length +
    diff.downgraded.length;
}

// ─── TEXT ────────────────────────────────────────────────────────────────────

function textSection(
  title: string,
  colour: string,
  entries: DiffEntry[],
  formatRow: (e: DiffEntry) => string
): string {
  if (entries.length === 0) return "";
  const lines: string[] = [];
  lines.push(col(`\n${title} (${entries.length})`, colour + c.bold));
  for (const e of entries) {
    lines.push("  " + formatRow(e));
  }
  return lines.join("\n");
}

export function renderText(diff: DiffResult): string {
  const lines: string[] = [];

  lines.push(
    textSection(
      "✨ Added",
      c.green,
      diff.added,
      (e) =>
        `${col("+", c.green)} ${pad(e.name, 40)} ${pad("—", 12)} → ${col(ver(e.to), c.green)}${e.isDev ? col("  (dev)", c.dim) : ""}`
    )
  );

  lines.push(
    textSection(
      "⬆️  Upgraded",
      c.cyan,
      diff.upgraded,
      (e) =>
        `${col("~", c.cyan)} ${pad(e.name, 40)} ${pad(ver(e.from), 12)} → ${pad(ver(e.to), 12)} ${bumpLabelAnsi(e)}${e.isDev ? col("  (dev)", c.dim) : ""}`
    )
  );

  lines.push(
    textSection(
      "⬇️  Downgraded",
      c.red,
      diff.downgraded,
      (e) =>
        `${col("v", c.red)} ${pad(e.name, 40)} ${pad(ver(e.from), 12)} → ${pad(ver(e.to), 12)} ${bumpLabelAnsi(e)}${e.isDev ? col("  (dev)", c.dim) : ""}`
    )
  );

  lines.push(
    textSection(
      "🗑️  Removed",
      c.red,
      diff.removed,
      (e) =>
        `${col("-", c.red)} ${pad(e.name, 40)} ${pad(ver(e.from), 12)} → —${e.isDev ? col("  (dev)", c.dim) : ""}`
    )
  );

  const total = totalChanges(diff);
  const majors = majorCount(diff);

  if (total === 0) {
    lines.push(col("\nNo dependency changes detected.", c.dim));
  } else {
    const summary = `\n${total} package${total !== 1 ? "s" : ""} changed${majors > 0 ? `, ${majors} major upgrade${majors !== 1 ? "s" : ""} — review carefully` : ""}.`;
    lines.push(col(summary, c.bold));
  }

  return lines.filter(Boolean).join("\n") + "\n";
}

// ─── MARKDOWN ────────────────────────────────────────────────────────────────

function mdTable(entries: DiffEntry[], type: "added" | "removed" | "changed"): string {
  const rows: string[] = [];

  if (type === "added") {
    rows.push("| Package | Version |");
    rows.push("| ------- | ------- |");
    for (const e of entries) {
      const dev = e.isDev ? " *(dev)*" : "";
      rows.push(`| \`${e.name}\`${dev} | \`${ver(e.to)}\` |`);
    }
  } else if (type === "removed") {
    rows.push("| Package | Was |");
    rows.push("| ------- | --- |");
    for (const e of entries) {
      const dev = e.isDev ? " *(dev)*" : "";
      rows.push(`| \`${e.name}\`${dev} | \`${ver(e.from)}\` |`);
    }
  } else {
    rows.push("| Package | From | To | Bump |");
    rows.push("| ------- | ---- | -- | ---- |");
    for (const e of entries) {
      const dev = e.isDev ? " *(dev)*" : "";
      const bump = e.bump === "major" || e.bump === "downgrade"
        ? `**${bumpLabel(e)}**`
        : bumpLabel(e);
      rows.push(`| \`${e.name}\`${dev} | \`${ver(e.from)}\` | \`${ver(e.to)}\` | ${bump} |`);
    }
  }

  return rows.join("\n");
}

export function renderMarkdown(diff: DiffResult): string {
  const lines: string[] = [];
  lines.push("## Dependency Diff\n");

  if (diff.added.length > 0) {
    lines.push(`### ✨ Added (${diff.added.length})\n`);
    lines.push(mdTable(diff.added, "added"));
    lines.push("");
  }

  if (diff.upgraded.length > 0) {
    lines.push(`### ⬆️ Upgraded (${diff.upgraded.length})\n`);
    lines.push(mdTable(diff.upgraded, "changed"));
    lines.push("");
  }

  if (diff.downgraded.length > 0) {
    lines.push(`### ⬇️ Downgraded (${diff.downgraded.length})\n`);
    lines.push(mdTable(diff.downgraded, "changed"));
    lines.push("");
  }

  if (diff.removed.length > 0) {
    lines.push(`### 🗑️ Removed (${diff.removed.length})\n`);
    lines.push(mdTable(diff.removed, "removed"));
    lines.push("");
  }

  const total = totalChanges(diff);
  const majors = majorCount(diff);

  if (total === 0) {
    lines.push("_No dependency changes detected._\n");
  } else {
    lines.push(
      `---\n**${total} package${total !== 1 ? "s" : ""} changed**${majors > 0 ? ` · **${majors} major upgrade${majors !== 1 ? "s" : ""} — review carefully** ⚠️` : ""}\n`
    );
  }

  return lines.join("\n");
}

// ─── JSON ────────────────────────────────────────────────────────────────────

export function renderJson(diff: DiffResult): string {
  const output = {
    summary: {
      added: diff.added.length,
      removed: diff.removed.length,
      upgraded: diff.upgraded.length,
      downgraded: diff.downgraded.length,
      total: totalChanges(diff),
      majorUpgrades: diff.upgraded.filter((e) => e.bump === "major").length,
    },
    added: diff.added,
    removed: diff.removed,
    upgraded: diff.upgraded,
    downgraded: diff.downgraded,
  };
  return JSON.stringify(output, null, 2);
}

// ─── Main render dispatcher ───────────────────────────────────────────────────

export function render(diff: DiffResult, format: OutputFormat): string {
  switch (format) {
    case "markdown":
      return renderMarkdown(diff);
    case "json":
      return renderJson(diff);
    default:
      return renderText(diff);
  }
}
