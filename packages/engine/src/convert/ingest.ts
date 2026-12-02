import { parseDocument, type GameDocument } from "@pcp/schema";
import { documentFromJava, isJavaPack } from "./java.js";
import { documentFromPcc } from "./pcc.js";
import { documentFromV1, isV1Document } from "./v1.js";

export type IngestKind = "v3" | "v1" | "java" | "pcc";

export type IngestResult = {
  kind: IngestKind;
  document: GameDocument;
};

function looksLikePcc(text: string, filename?: string): boolean {
  const name = filename?.toLowerCase() ?? "";
  if (name.endsWith(".txt") || name.endsWith(".pcc") || name.endsWith("dsp.txt")) {
    return true;
  }
  const trimmed = text.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) return false;
  return trimmed.split(/\r?\n/).some((line) => {
    const t = line.trim();
    return t.length > 0 && !t.startsWith("#") && t.includes(";");
  });
}

export function ingestSource(text: string, filename?: string): IngestResult {
  if (looksLikePcc(text, filename)) {
    const gameId = filename
      ? filename.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")
      : "pcc-import";
    return {
      kind: "pcc",
      document: documentFromPcc(text, {
        gameId: gameId || "pcc-import",
        name: filename ?? "PCC import",
      }),
    };
  }

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Not JSON, and not a PCC ;-separated recipe list");
  }

  if (
    data &&
    typeof data === "object" &&
    (data as { dataType?: string }).dataType === "game-pack"
  ) {
    return { kind: "v3", document: parseDocument(data) };
  }
  if (isJavaPack(data)) {
    return {
      kind: "java",
      document: documentFromJava(data, { name: filename ?? "Java import" }),
    };
  }
  if (isV1Document(data)) {
    return {
      kind: "v1",
      document: documentFromV1(data, { name: filename ?? "v1 import" }),
    };
  }
  throw new Error("Unrecognized pack. Expected v3 game-pack, planner v1 JSON, Java registries, or PCC txt.");
}
