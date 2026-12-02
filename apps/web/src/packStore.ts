import {
  MemoryStore,
  ScenarioStore,
  createScenario,
  type Command,
  type CommandResult,
  type PreviewResult,
  type ScenarioCommand,
  type ScenarioCommandResult,
} from "@pcp/engine";
import {
  emptyDocument,
  type GameDocument,
  type Scenario,
  type WorkspaceBlob,
} from "@pcp/schema";
import { createStore } from "zustand/vanilla";
import { idbPersist, type PackPersist } from "./idb";
import { sampleDocument, sampleScenario, sampleWorkspace } from "./samplePack";

export type Tab = "board" | "graph" | "run" | "dash" | "io" | "pack";
export type LibraryKind = "stocks" | "sites" | "processes";
export type SessionMode = "local" | "hosted";

export type HostedSession = {
  workspaceId: string;
  workspaceName: string;
  role?: string;
  joinCode?: string;
};

export type PackUser = {
  id: string;
  email: string | null;
  isAnonymous: boolean;
};

export type CloudSave = (blob: WorkspaceBlob) => Promise<void>;

export type PackState = {
  ready: boolean;
  document: GameDocument;
  scenario: Scenario;
  scenarios: Scenario[];
  activeScenarioId: string;
  preview: PreviewResult | null;
  error: string | null;
  notice: string | null;
  tab: Tab;
  libraryKind: LibraryKind;
  selectedProcessId: string | null;
  selectedStockId: string | null;
  selectedSiteId: string | null;
  selectedSiteInstanceId: string | null;
  mode: SessionMode;
  user: PackUser | null;
  hosted: HostedSession | null;
  hydrate: () => Promise<void>;
  dispatch: (command: Command) => CommandResult;
  dispatchScenario: (command: ScenarioCommand) => ScenarioCommandResult;
  setActiveScenario: (id: string) => void;
  addScenario: (name?: string) => void;
  renameScenario: (id: string, name: string) => void;
  removeScenario: (id: string) => void;
  ensureScenario: () => void;
  setTab: (tab: Tab) => void;
  setLibraryKind: (kind: LibraryKind) => void;
  selectProcess: (id: string | null) => void;
  selectStock: (id: string | null) => void;
  selectSite: (id: string | null) => void;
  selectSiteInstance: (id: string | null) => void;
  clearSelection: () => void;
  clearMessages: () => void;
  reportError: (error: string) => void;
  setCloudSave: (save: CloudSave | null, debounceMs?: number) => void;
  setUser: (user: PackUser | null) => void;
  connectHosted: (session: HostedSession, blob?: WorkspaceBlob) => void;
  disconnectHosted: () => void;
  currentBlob: () => WorkspaceBlob;
  /** Replace pack + runs with the bundled wood-grain demo workspace. */
  loadSampleWorkspace: () => void;
};

function isMutating(command: Command): boolean {
  return command.op !== "process.preview";
}

function defaultScenario(): Scenario {
  return sampleScenario();
}

function nextScenarioId(existing: Scenario[]): string {
  const used = new Set(existing.map((s) => s.id));
  let n = 1;
  let id = `run-${n}`;
  while (used.has(id)) {
    n += 1;
    id = `run-${n}`;
  }
  return id;
}

export function createPackStore(
  persist: PackPersist = idbPersist,
  options: { cloudSave?: CloudSave; debounceMs?: number } = {},
) {
  let memory = new MemoryStore();
  let scenarioStore = new ScenarioStore(defaultScenario());
  let scenarios: Scenario[] = [scenarioStore.get()];
  let activeScenarioId = scenarios[0]!.id;
  let cloudSave: CloudSave | null = options.cloudSave ?? null;
  let debounceMs = options.debounceMs ?? 800;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const blobOf = (): WorkspaceBlob => ({
    dataType: "workspace-blob",
    formatVersion: 1,
    pack: memory.get(),
    scenarios: scenarios.map((s) =>
      s.id === activeScenarioId ? scenarioStore.get() : s,
    ),
    activeScenarioId,
  });

  const scheduleCloud = (set: (partial: Partial<PackState>) => void) => {
    if (!cloudSave) return;
    if (timer) clearTimeout(timer);
    const save = cloudSave;
    timer = setTimeout(() => {
      void save(blobOf()).catch((err: unknown) => {
        set({ error: err instanceof Error ? err.message : String(err) });
      });
    }, debounceMs);
  };

  const persistAll = (set: (partial: Partial<PackState>) => void) => {
    const blob = blobOf();
    void persist.save(blob).catch((err: unknown) => {
      set({ error: err instanceof Error ? err.message : String(err) });
    });
    if (getMode() === "hosted") scheduleCloud(set);
  };

  let getMode: () => SessionMode = () => "local";

  const syncScenarioList = () => {
    scenarios = scenarios.map((s) =>
      s.id === activeScenarioId ? scenarioStore.get() : s,
    );
  };

  return createStore<PackState>()((set, get) => {
    getMode = () => get().mode;

    return {
      ready: false,
      document: emptyDocument(),
      scenario: defaultScenario(),
      scenarios: [defaultScenario()],
      activeScenarioId: "demo-run",
      preview: null,
      error: null,
      notice: null,
      tab: "graph",
      libraryKind: "stocks",
      selectedProcessId: null,
      selectedStockId: null,
      selectedSiteId: null,
      selectedSiteInstanceId: null,
      mode: "local",
      user: null,
      hosted: null,

      currentBlob: () => blobOf(),

      loadSampleWorkspace: () => {
        const blob = sampleWorkspace();
        memory = new MemoryStore(blob.pack);
        scenarios = blob.scenarios.map((s) => structuredClone(s));
        activeScenarioId = blob.activeScenarioId ?? scenarios[0]!.id;
        scenarioStore = new ScenarioStore(
          scenarios.find((s) => s.id === activeScenarioId) ?? scenarios[0]!,
        );
        persistAll(set);
        set({
          document: memory.get(),
          scenario: scenarioStore.get(),
          scenarios: scenarios.map((s) => structuredClone(s)),
          activeScenarioId,
          selectedSiteInstanceId: null,
          selectedProcessId: null,
          selectedStockId: null,
          selectedSiteId: null,
          preview: null,
          notice: "Loaded wood/grain demo pack and run",
          error: null,
          tab: "run",
        });
      },

      hydrate: async () => {
        try {
          const loaded = await persist.load();
          const initialPack = loaded?.pack ?? sampleDocument();
          memory = new MemoryStore(initialPack);
          if (!loaded) {
            scenarios = [sampleScenario()];
            activeScenarioId = scenarios[0]!.id;
            scenarioStore = new ScenarioStore(scenarios[0]!);
            await persist.save(blobOf());
          } else {
            scenarios =
              loaded.scenarios.length > 0
                ? loaded.scenarios
                : [defaultScenario()];
            activeScenarioId =
              loaded.activeScenarioId &&
              scenarios.some((s) => s.id === loaded.activeScenarioId)
                ? loaded.activeScenarioId
                : scenarios[0]!.id;
            scenarioStore = new ScenarioStore(
              scenarios.find((s) => s.id === activeScenarioId) ?? scenarios[0]!,
            );
          }
          set({
            ready: true,
            document: memory.get(),
            scenario: scenarioStore.get(),
            scenarios: scenarios.map((s) => structuredClone(s)),
            activeScenarioId,
            error: null,
          });
        } catch (err) {
          memory = new MemoryStore();
          scenarios = [defaultScenario()];
          activeScenarioId = scenarios[0]!.id;
          scenarioStore = new ScenarioStore(scenarios[0]!);
          set({
            ready: true,
            document: memory.get(),
            scenario: scenarioStore.get(),
            scenarios: scenarios.map((s) => structuredClone(s)),
            activeScenarioId,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      },

      dispatch: (command) => {
        const result = memory.apply(command);
        if (!result.ok) {
          set({
            error: result.error,
            notice: null,
            document: memory.get(),
          });
          return result;
        }
        if (isMutating(command)) {
          persistAll(set);
        }
        const notice =
          command.op === "document.merge"
            ? "Merged into this pack"
            : command.op === "document.replace"
              ? "Replaced this pack"
              : command.op === "document.reset"
                ? "Reset this pack"
                : null;
        let preview = result.preview ?? get().preview;
        set({
          document: memory.get(),
          preview,
          error: null,
          notice,
        });
        return result;
      },

      dispatchScenario: (command) => {
        const result = scenarioStore.apply(memory.get(), command);
        if (!result.ok) {
          set({
            error: result.error,
            notice: null,
            scenario: scenarioStore.get(),
          });
          return result;
        }
        syncScenarioList();
        persistAll(set);
        let selectedSiteInstanceId = get().selectedSiteInstanceId;
        if (command.op === "scenario.spawnSite") {
          selectedSiteInstanceId =
            scenarioStore.get().sites.at(-1)?.id ?? selectedSiteInstanceId;
        } else if (
          command.op === "scenario.removeSite" &&
          selectedSiteInstanceId === command.id
        ) {
          selectedSiteInstanceId = null;
        }
        set({
          scenario: scenarioStore.get(),
          scenarios: scenarios.map((s) => structuredClone(s)),
          error: null,
          notice: result.notice ?? null,
          selectedSiteInstanceId,
        });
        return result;
      },

      setActiveScenario: (id) => {
        syncScenarioList();
        const found = scenarios.find((s) => s.id === id);
        if (!found) return;
        activeScenarioId = id;
        scenarioStore = new ScenarioStore(found);
        persistAll(set);
        set({
          activeScenarioId,
          scenario: scenarioStore.get(),
          scenarios: scenarios.map((s) => structuredClone(s)),
          selectedSiteInstanceId: null,
          notice: `Switched to ${found.name}`,
        });
      },

      addScenario: (name) => {
        syncScenarioList();
        const id = nextScenarioId(scenarios);
        const created = createScenario(id, name?.trim() || `Run ${scenarios.length + 1}`);
        scenarios = [...scenarios, created];
        activeScenarioId = id;
        scenarioStore = new ScenarioStore(created);
        persistAll(set);
        set({
          activeScenarioId,
          scenario: scenarioStore.get(),
          scenarios: scenarios.map((s) => structuredClone(s)),
          selectedSiteInstanceId: null,
          notice: `Created ${created.name}`,
          error: null,
        });
      },

      renameScenario: (id, name) => {
        const next = name.trim();
        if (!next) return;
        syncScenarioList();
        scenarios = scenarios.map((s) =>
          s.id === id ? { ...s, name: next } : s,
        );
        if (activeScenarioId === id) {
          scenarioStore = new ScenarioStore(
            scenarios.find((s) => s.id === id)!,
          );
        }
        persistAll(set);
        set({
          scenario: scenarioStore.get(),
          scenarios: scenarios.map((s) => structuredClone(s)),
        });
      },

      removeScenario: (id) => {
        if (scenarios.length <= 1) {
          set({ error: "Keep at least one scenario" });
          return;
        }
        syncScenarioList();
        scenarios = scenarios.filter((s) => s.id !== id);
        if (activeScenarioId === id) {
          activeScenarioId = scenarios[0]!.id;
          scenarioStore = new ScenarioStore(scenarios[0]!);
        }
        persistAll(set);
        set({
          activeScenarioId,
          scenario: scenarioStore.get(),
          scenarios: scenarios.map((s) => structuredClone(s)),
          selectedSiteInstanceId: null,
          notice: "Removed scenario",
          error: null,
        });
      },

      ensureScenario: () => {
        if (scenarios.length > 0) return;
        const created = defaultScenario();
        scenarios = [created];
        activeScenarioId = created.id;
        scenarioStore = new ScenarioStore(created);
        persistAll(set);
        set({
          scenario: scenarioStore.get(),
          scenarios: scenarios.map((s) => structuredClone(s)),
          activeScenarioId,
        });
      },

      setTab: (tab) => set({ tab }),
      setLibraryKind: (libraryKind) => set({ libraryKind }),
      selectProcess: (selectedProcessId) => {
        set({
          selectedProcessId,
          selectedStockId: null,
          selectedSiteId: null,
          libraryKind: "processes",
          preview: null,
        });
        if (selectedProcessId) {
          get().dispatch({
            op: "process.preview",
            preview: { processId: selectedProcessId },
          });
        }
      },
      selectStock: (selectedStockId) =>
        set({
          selectedStockId,
          selectedSiteId: null,
          selectedProcessId: null,
          libraryKind: "stocks",
          preview: null,
        }),
      selectSite: (selectedSiteId) =>
        set({
          selectedSiteId,
          selectedStockId: null,
          selectedProcessId: null,
          libraryKind: "sites",
          preview: null,
        }),
      selectSiteInstance: (selectedSiteInstanceId) =>
        set({ selectedSiteInstanceId }),
      clearSelection: () =>
        set({
          selectedProcessId: null,
          selectedStockId: null,
          selectedSiteId: null,
          preview: null,
        }),
      clearMessages: () => set({ error: null, notice: null }),
      reportError: (error) => set({ error, notice: null }),
      setCloudSave: (save, ms) => {
        cloudSave = save;
        if (ms !== undefined) debounceMs = ms;
        if (!save && timer) {
          clearTimeout(timer);
          timer = null;
        }
      },
      setUser: (user) => set({ user }),
      connectHosted: (session, blob) => {
        if (blob) {
          memory = new MemoryStore(blob.pack);
          scenarios =
            blob.scenarios.length > 0 ? blob.scenarios : [defaultScenario()];
          activeScenarioId =
            blob.activeScenarioId &&
            scenarios.some((s) => s.id === blob.activeScenarioId)
              ? blob.activeScenarioId
              : scenarios[0]!.id;
          scenarioStore = new ScenarioStore(
            scenarios.find((s) => s.id === activeScenarioId) ?? scenarios[0]!,
          );
          void persist.save(blobOf());
        }
        set({
          mode: "hosted",
          hosted: session,
          document: memory.get(),
          scenario: scenarioStore.get(),
          scenarios: scenarios.map((s) => structuredClone(s)),
          activeScenarioId,
          notice: session.joinCode
            ? `hosted · join code ${session.joinCode}`
            : `hosted · ${session.workspaceName}`,
          error: null,
        });
      },
      disconnectHosted: () => {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        cloudSave = null;
        set({
          mode: "local",
          hosted: null,
          notice: "back on local IndexedDB",
        });
      },
    };
  });
}

export const packStore = createPackStore();
