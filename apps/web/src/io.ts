import {
  documentToJava,
  documentToPcc,
  ingestSource,
  type IngestResult,
} from "@pcp/engine";
import type { GameDocument } from "@pcp/schema";

export function isBlankPack(document: GameDocument): boolean {
  return (
    document.stocks.length +
      document.sites.length +
      document.processes.length ===
    0
  );
}

function downloadText(filename: string, contents: string, type: string) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const a = window.document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadDocument(document: GameDocument): void {
  downloadText(
    `${document.gameId || "pack"}.json`,
    JSON.stringify(document, null, 2) + "\n",
    "application/json",
  );
}

export function downloadJava(document: GameDocument): void {
  downloadText(
    `${document.gameId || "pack"}-java.json`,
    JSON.stringify(documentToJava(document), null, 2) + "\n",
    "application/json",
  );
}

export function downloadPcc(document: GameDocument): void {
  downloadText(
    `${document.gameId || "pack"}.txt`,
    documentToPcc(document),
    "text/plain",
  );
}

export async function readPackFile(file: File): Promise<IngestResult> {
  const text = await file.text();
  return ingestSource(text, file.name);
}
