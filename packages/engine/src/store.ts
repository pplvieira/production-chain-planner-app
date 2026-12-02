import { emptyDocument, type GameDocument } from "@pcp/schema";
import { applyCommand, type Command, type CommandResult } from "./commands.js";

export class MemoryStore {
  private document: GameDocument;
  constructor(document: GameDocument = emptyDocument()) {
    this.document = document;
  }

  get(): GameDocument {
    return structuredClone(this.document);
  }

  apply(command: Command): CommandResult {
    const result = applyCommand(this.document, command);
    if (result.ok && command.op !== "process.preview") {
      this.document = result.document;
    }
    return result;
  }
}
