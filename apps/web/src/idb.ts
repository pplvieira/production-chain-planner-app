import {
  emptyWorkspaceBlob,
  unwrapWorkspace,
  type GameDocument,
  type WorkspaceBlob,
} from "@pcp/schema";

const DB_NAME = "pcp-v2";
const DB_VERSION = 2;
const STORE = "packs";
export const PACK_KEY = "current";

export type PackPersist = {
  load: () => Promise<WorkspaceBlob | null>;
  save: (blob: WorkspaceBlob) => Promise<void>;
  clear: () => Promise<void>;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("indexedDB open failed"));
  });
}

export async function loadWorkspace(): Promise<WorkspaceBlob | null> {
  const db = await openDb();
  const raw = await new Promise<unknown>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(PACK_KEY);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error ?? new Error("indexedDB get failed"));
  });
  if (raw == null) return null;
  return unwrapWorkspace(raw);
}

/** @deprecated Prefer loadWorkspace — kept for tests that only care about the pack. */
export async function loadPack(): Promise<GameDocument | null> {
  const blob = await loadWorkspace();
  return blob?.pack ?? null;
}

export async function saveWorkspace(blob: WorkspaceBlob): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("indexedDB put failed"));
    tx.objectStore(STORE).put(blob, PACK_KEY);
  });
}

export async function savePack(document: GameDocument): Promise<void> {
  const existing = await loadWorkspace();
  await saveWorkspace({
    ...(existing ?? emptyWorkspaceBlob(document)),
    pack: document,
  });
}

export async function clearPack(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("indexedDB clear failed"));
    tx.objectStore(STORE).delete(PACK_KEY);
  });
}

export const idbPersist: PackPersist = {
  load: loadWorkspace,
  save: saveWorkspace,
  clear: clearPack,
};

export function memoryPersist(
  initial: WorkspaceBlob | GameDocument | null = null,
): PackPersist {
  let held: WorkspaceBlob | null =
    initial == null
      ? null
      : "dataType" in initial && initial.dataType === "workspace-blob"
        ? initial
        : emptyWorkspaceBlob(initial as GameDocument);
  return {
    load: async () => held,
    save: async (blob) => {
      held = blob;
    },
    clear: async () => {
      held = null;
    },
  };
}
