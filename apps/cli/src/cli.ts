import { parseArgs } from "node:util";
import path from "node:path";
import {
  MemoryStore,
  ScenarioStore,
  createScenario,
  documentToJava,
  documentToPcc,
  dumpMarkdown,
  ingestSource,
  type Command,
  type ScenarioCommand,
} from "@pcp/engine";
import {
  emptyDocument,
  parseDocument,
  parseScenario,
  type GameDocument,
  type Scenario,
} from "@pcp/schema";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

export type CliIo = {
  read: (path: string) => string;
  write: (path: string, contents: string) => void;
  exists: (path: string) => boolean;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
};

export const defaultIo: CliIo = {
  read: (path) => readFileSync(path, "utf8"),
  write: (path, contents) => writeFileSync(path, contents, "utf8"),
  exists: (path) => existsSync(path),
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
};

/** pnpm --filter runs with cwd=apps/cli; INIT_CWD is the directory the user typed in. */
function resolvePackFile(file: string, io: CliIo): string {
  if (path.isAbsolute(file) || io.exists(file)) return file;
  const init = process.env.INIT_CWD;
  if (init) {
    const candidate = path.join(init, file);
    if (io.exists(candidate)) return candidate;
  }
  return file;
}

function scenarioPathFor(packFile: string): string {
  const dir = path.dirname(packFile);
  const base = path.basename(packFile, path.extname(packFile));
  return path.join(dir, `${base}.scenario.json`);
}

function loadDoc(file: string, io: CliIo): GameDocument {
  if (!io.exists(file)) return emptyDocument({ gameId: "local", name: "Untitled pack" });
  return parseDocument(JSON.parse(io.read(file)));
}

function saveDoc(file: string, doc: GameDocument, io: CliIo) {
  io.write(file, JSON.stringify(doc, null, 2) + "\n");
}

function loadScenario(file: string, io: CliIo): Scenario {
  if (!io.exists(file)) return createScenario("run", "Run");
  return parseScenario(JSON.parse(io.read(file)));
}

function saveScenario(file: string, scenario: Scenario, io: CliIo) {
  io.write(file, JSON.stringify(scenario, null, 2) + "\n");
}

function fail(io: CliIo, message: string, code = 1): number {
  io.stderr(message + "\n");
  return code;
}

const USAGE = `pcp — production-chain planner commands

Usage:
  pcp [--file pack.json] dump [--format md|json]
  pcp [--file pack.json] import <path> [--mode merge|replace]
  pcp [--file pack.json] export <path> [--format v3|java|pcc-txt]
  pcp [--file pack.json] stock add --id <id> --name <name> [--ticker <t>]
  pcp [--file pack.json] stock remove --id <id>
  pcp [--file pack.json] process preview --id <id>
  pcp [--file pack.json] process upsert --json <json>
  pcp [--file pack.json] [--scenario scenario.json] scenario spawn --type <site-type> [--id <id>]
  pcp [--file pack.json] [--scenario scenario.json] scenario start --id <process-id> [--site <instance-id>]
  pcp [--file pack.json] [--scenario scenario.json] scenario step
  pcp [--file pack.json] [--scenario scenario.json] scenario play [--steps <n>]
  pcp [--file pack.json] [--scenario scenario.json] scenario reset
  pcp [--file pack.json] [--scenario scenario.json] scenario set-pile --stock <id> --amount <n>
`;

/** pnpm often forwards a bare `--` separator; strip it so --file stays an option. */
export function stripArgSeparators(argv: string[]): string[] {
  const out = [...argv];
  while (out[0] === "--") out.shift();
  return out;
}

export function runCli(argv: string[], io: CliIo = defaultIo): number {
  const args = stripArgSeparators(argv);
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: {
        file: { type: "string", short: "f" },
        scenario: { type: "string" },
        format: { type: "string" },
        mode: { type: "string" },
        id: { type: "string" },
        name: { type: "string" },
        ticker: { type: "string" },
        type: { type: "string" },
        site: { type: "string" },
        stock: { type: "string" },
        amount: { type: "string" },
        steps: { type: "string" },
        json: { type: "string" },
        help: { type: "boolean", short: "h" },
      },
    });
  } catch (err) {
    return fail(io, err instanceof Error ? err.message : String(err));
  }

  if (parsed.values.help || parsed.positionals[0] === "help") {
    io.stdout(USAGE);
    return 0;
  }

  const file = resolvePackFile(parsed.values.file ?? "pack.json", io);
  const scenarioFile = resolvePackFile(
    parsed.values.scenario ?? scenarioPathFor(file),
    io,
  );
  const [cmd, sub, ...rest] = parsed.positionals;
  if (!cmd) {
    io.stdout(USAGE);
    return 0;
  }

  const store = new MemoryStore(loadDoc(file, io));

  const apply = (command: Command, persist = true): number => {
    const result = store.apply(command);
    if (!result.ok) return fail(io, result.error);
    if (persist) saveDoc(file, result.document, io);
    if (result.preview) {
      io.stdout(JSON.stringify(result.preview, null, 2) + "\n");
    }
    return 0;
  };

  if (cmd === "dump") {
    const format = parsed.values.format ?? "md";
    const doc = store.get();
    if (format === "json") {
      io.stdout(JSON.stringify(doc, null, 2) + "\n");
      return 0;
    }
    if (format !== "md") return fail(io, `unknown dump format: ${format}`);
    io.stdout(dumpMarkdown(doc));
    return 0;
  }

  if (cmd === "import") {
    const pathArg = sub;
    if (!pathArg) return fail(io, "import requires a path");
    let incoming;
    try {
      incoming = ingestSource(io.read(pathArg), pathArg).document;
    } catch (err) {
      return fail(io, err instanceof Error ? err.message : String(err));
    }
    const mode = parsed.values.mode ?? "merge";
    if (mode === "replace") return apply({ op: "document.replace", document: incoming });
    if (mode === "merge") return apply({ op: "document.merge", document: incoming });
    return fail(io, `unknown import mode: ${mode}`);
  }

  if (cmd === "export") {
    const pathArg = sub;
    if (!pathArg) return fail(io, "export requires a path");
    const format = parsed.values.format ?? "v3";
    const doc = store.get();
    if (format === "v3") {
      saveDoc(pathArg, doc, io);
      return 0;
    }
    if (format === "pcc-txt") {
      io.write(pathArg, documentToPcc(doc));
      return 0;
    }
    if (format === "java") {
      io.write(pathArg, JSON.stringify(documentToJava(doc), null, 2) + "\n");
      return 0;
    }
    return fail(io, `unknown export format: ${format}`);
  }

  if (cmd === "stock" && sub === "add") {
    const id = parsed.values.id;
    const name = parsed.values.name;
    if (!id || !name) return fail(io, "stock add requires --id and --name");
    return apply({
      op: "stock.upsert",
      stock: { id, name, ticker: parsed.values.ticker },
    });
  }

  if (cmd === "stock" && sub === "remove") {
    const id = parsed.values.id;
    if (!id) return fail(io, "stock remove requires --id");
    return apply({ op: "stock.remove", id });
  }

  if (cmd === "process" && sub === "preview") {
    const id = parsed.values.id;
    if (!id) return fail(io, "process preview requires --id");
    return apply({ op: "process.preview", preview: { processId: id } }, false);
  }

  if (cmd === "process" && sub === "apply") {
    return fail(
      io,
      "process apply no longer writes the type pack; use: pcp scenario start --id <process>",
    );
  }

  if (cmd === "process" && sub === "upsert") {
    const raw = parsed.values.json ?? rest.join(" ");
    if (!raw) return fail(io, "process upsert requires --json");
    return apply({ op: "process.upsert", process: JSON.parse(raw) });
  }

  if (cmd === "scenario") {
    const scenarioStore = new ScenarioStore(loadScenario(scenarioFile, io));
    const applyScenario = (command: ScenarioCommand): number => {
      const result = scenarioStore.apply(store.get(), command);
      if (!result.ok) return fail(io, result.error);
      saveScenario(scenarioFile, result.scenario, io);
      if (result.notice) io.stdout(result.notice + "\n");
      io.stdout(JSON.stringify(result.scenario, null, 2) + "\n");
      return 0;
    };

    if (sub === "spawn") {
      const type = parsed.values.type;
      if (!type) return fail(io, "scenario spawn requires --type");
      return applyScenario({
        op: "scenario.spawnSite",
        type,
        id: parsed.values.id,
        name: parsed.values.name,
      });
    }

    if (sub === "start") {
      const id = parsed.values.id;
      if (!id) return fail(io, "scenario start requires --id <process-id>");
      return applyScenario({
        op: "scenario.start",
        processId: id,
        siteInstanceId: parsed.values.site,
      });
    }

    if (sub === "step") return applyScenario({ op: "scenario.step" });

    if (sub === "play") {
      const stepsRaw = parsed.values.steps;
      const steps = stepsRaw ? Number(stepsRaw) : 24;
      if (!Number.isInteger(steps) || steps < 1) {
        return fail(io, "scenario play requires a positive --steps integer");
      }
      return applyScenario({ op: "scenario.play", steps });
    }

    if (sub === "reset") return applyScenario({ op: "scenario.reset" });

    if (sub === "set-pile") {
      const stock = parsed.values.stock;
      const amountRaw = parsed.values.amount;
      if (!stock || amountRaw === undefined) {
        return fail(io, "scenario set-pile requires --stock and --amount");
      }
      const amount = Number(amountRaw);
      if (!Number.isFinite(amount)) {
        return fail(io, "scenario set-pile --amount must be a number");
      }
      return applyScenario({ op: "scenario.setPile", stock, amount });
    }

    return fail(io, `unknown scenario command: ${sub ?? ""}\n${USAGE}`);
  }

  return fail(io, `unknown command: ${parsed.positionals.join(" ")}\n${USAGE}`);
}
