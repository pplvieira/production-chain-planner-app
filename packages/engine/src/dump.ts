import type { GameDocument } from "@pcp/schema";
import { previewProcess } from "./preview.js";

function cell(value: unknown): string {
  const text = value === undefined || value === null ? "" : String(value);
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ");
}

function table(headers: string[], rows: string[][]): string {
  const head = `| ${headers.join(" | ")} |`;
  const sep = `| ${headers.map(() => "---").join(" | ")} |`;
  const body = rows.map((r) => `| ${r.map(cell).join(" | ")} |`).join("\n");
  return [head, sep, body].join("\n");
}

function exprCell(expr: number | string | undefined): string {
  if (expr === undefined) return "";
  return typeof expr === "number" ? String(expr) : `\`${expr}\``;
}

export function dumpMarkdown(document: GameDocument): string {
  const lines: string[] = [];
  lines.push(`# ${document.name}`);
  lines.push("");
  lines.push(`- gameId: \`${document.gameId}\``);
  lines.push(`- formatVersion: ${document.formatVersion}`);
  lines.push("");

  const envKeys = Object.keys(document.env);
  if (envKeys.length > 0) {
    lines.push("## Env");
    lines.push("");
    lines.push(
      table(
        ["key", "value"],
        envKeys.map((k) => [k, String(document.env[k])]),
      ),
    );
    lines.push("");
  }

  if (document.fieldDefs.length > 0) {
    lines.push("## Field defs");
    lines.push("");
    lines.push(
      table(
        ["key", "appliesTo", "type", "default"],
        document.fieldDefs.map((d) => [
          d.key,
          d.appliesTo,
          d.type,
          d.default === undefined ? "" : String(d.default),
        ]),
      ),
    );
    lines.push("");
  }

  lines.push("## Stocks");
  lines.push("");
  if (document.stocks.length === 0) {
    lines.push("_none_");
  } else {
    lines.push(
      table(
        ["id", "name", "ticker", "tags"],
        document.stocks.map((s) => [
          s.id,
          s.name,
          s.ticker ?? "",
          s.tags.join(", "),
        ]),
      ),
    );
  }
  lines.push("");

  lines.push("## Sites");
  lines.push("");
  if (document.sites.length === 0) {
    lines.push("_none_");
  } else {
    lines.push(
      table(
        ["id", "name", "phases", "state"],
        document.sites.map((s) => [
          s.id,
          s.name,
          s.phases.join(", "),
          Object.entries(s.state)
            .map(([k, v]) => `${k}=${v}`)
            .join(", "),
        ]),
      ),
    );
  }
  lines.push("");

  lines.push("## Processes");
  lines.push("");
  if (document.processes.length === 0) {
    lines.push("_none_");
  } else {
    for (const process of document.processes) {
      lines.push(`### ${process.id}`);
      lines.push("");
      lines.push(`- name: ${process.name}`);
      if (process.anySite) lines.push("- sites: any");
      else if (process.sites.length > 0) {
        lines.push(`- sites: ${process.sites.map((s) => `\`${s}\``).join(", ")}`);
      }
      if (process.duration !== undefined) {
        lines.push(`- duration: ${exprCell(process.duration)}`);
      }
      for (const io of process.requiredIn) {
        lines.push(`- required in: \`${io.stock}\` ${exprCell(io.amount)}`);
      }
      for (const io of process.optionalIn) {
        lines.push(`- optional in: \`${io.stock}\` ${exprCell(io.amount)}`);
      }
      for (const io of process.outputs) {
        lines.push(`- output: \`${io.stock}\` ${exprCell(io.amount)}`);
      }
      for (const condition of process.conditions) {
        lines.push(`- condition (${condition.mode}): \`${condition.expr}\``);
      }
      for (const effect of process.effects) {
        lines.push(
          `- effect: ${effect.op} \`${effect.path}\` ${exprCell(effect.expr)}`,
        );
      }
      try {
        const preview = previewProcess(document, { processId: process.id });
        if (preview.outputs.length > 0) {
          lines.push(
            `- preview yields: ${preview.outputs
              .map((o) => `${o.stock}=${o.amount}`)
              .join(", ")} (canRun=${preview.canRun})`,
          );
        }
      } catch {
        lines.push("- preview: (needs more context)");
      }
      lines.push("");
    }
  }

  return lines.join("\n").trimEnd() + "\n";
}
