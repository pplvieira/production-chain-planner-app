import { useEffect, useId, useMemo, useState } from "react";
import type { TagAppliesTo } from "@pcp/schema";
import { AddReveal } from "./AddReveal";
import { Button } from "./ui/Button";
import { NameIdFields } from "./NameIdFields";
import { TagsManageDialog } from "./TagsManageDialog";
import { EntityInspector } from "./inspect/EntityInspector";
import { usePackStore } from "../usePackStore";
import type { LibraryKind } from "../packStore";

function kindToTagApplies(kind: LibraryKind): TagAppliesTo {
  if (kind === "stocks") return "stock";
  if (kind === "sites") return "site";
  return "process";
}

function processSiteLabel(process: {
  anySite: boolean;
  sites: string[];
}): string {
  if (process.anySite) return "@ any site";
  if (process.sites.length === 0) return "no site";
  return `@ ${process.sites.join(", ")}`;
}

const KINDS: {
  id: LibraryKind;
  label: string;
  add: string;
  tone: "moss" | "pond" | "kiln";
}[] = [
  { id: "stocks", label: "Stocks", add: "+ Add stock", tone: "moss" },
  { id: "sites", label: "Sites", add: "+ Add site", tone: "pond" },
  { id: "processes", label: "Processes", add: "+ Add process", tone: "kiln" },
];

type BoardDensity = "cards" | "table";

function matchesQuery(
  q: string,
  parts: (string | undefined)[],
  tags: string[],
): boolean {
  if (!q) return true;
  return (
    parts.some((p) => p?.toLowerCase().includes(q)) ||
    tags.some((t) => t.toLowerCase().includes(q) || t === q)
  );
}

function selectedClass(kind: LibraryKind, id: string, selected: string | null) {
  if (selected !== id) return "";
  return `is-on is-on-${kind}`;
}

export function BoardPanel() {
  const document = usePackStore((s) => s.document);
  const kind = usePackStore((s) => s.libraryKind);
  const setLibraryKind = usePackStore((s) => s.setLibraryKind);
  const selectedProcessId = usePackStore((s) => s.selectedProcessId);
  const selectedStockId = usePackStore((s) => s.selectedStockId);
  const selectedSiteId = usePackStore((s) => s.selectedSiteId);
  const selectProcess = usePackStore((s) => s.selectProcess);
  const selectStock = usePackStore((s) => s.selectStock);
  const selectSite = usePackStore((s) => s.selectSite);
  const clearSelection = usePackStore((s) => s.clearSelection);
  const dispatch = usePackStore((s) => s.dispatch);

  const [query, setQuery] = useState("");
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [newId, setNewId] = useState("");
  const [newName, setNewName] = useState("");
  const [idTouched, setIdTouched] = useState(false);
  const [density, setDensity] = useState<BoardDensity>("cards");
  const [addKey, setAddKey] = useState(0);
  const [tagsDialogOpen, setTagsDialogOpen] = useState(false);
  const sheetId = useId();

  const kindMeta = KINDS.find((k) => k.id === kind)!;
  const tagApplies = kindToTagApplies(kind);
  const q = query.trim().toLowerCase();

  const selected =
    kind === "stocks"
      ? selectedStockId
      : kind === "sites"
        ? selectedSiteId
        : selectedProcessId;

  const sheetOpen = Boolean(selected);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeSheet();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const t of document.tags) {
      if (t.appliesTo === tagApplies) set.add(t.id);
    }
    const entities =
      kind === "stocks"
        ? document.stocks
        : kind === "sites"
          ? document.sites
          : document.processes;
    for (const e of entities) e.tags.forEach((t) => set.add(t));
    return [...set].sort();
  }, [document, kind, tagApplies]);

  const tagNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of document.tags) {
      if (t.appliesTo === tagApplies) map.set(t.id, t.name);
    }
    return map;
  }, [document.tags, tagApplies]);

  const existingEntityIds = useMemo(() => {
    if (kind === "stocks") return new Set(document.stocks.map((s) => s.id));
    if (kind === "sites") return new Set(document.sites.map((s) => s.id));
    return new Set(document.processes.map((p) => p.id));
  }, [document, kind]);

  const stocks = useMemo(
    () =>
      document.stocks.filter((s) => {
        if (tagFilter && !s.tags.includes(tagFilter)) return false;
        return matchesQuery(q, [s.id, s.name, s.ticker], s.tags);
      }),
    [document.stocks, q, tagFilter],
  );
  const sites = useMemo(
    () =>
      document.sites.filter((s) => {
        if (tagFilter && !s.tags.includes(tagFilter)) return false;
        return matchesQuery(q, [s.id, s.name], s.tags);
      }),
    [document.sites, q, tagFilter],
  );
  const processes = useMemo(
    () =>
      document.processes.filter((s) => {
        if (tagFilter && !s.tags.includes(tagFilter)) return false;
        return matchesQuery(
          q,
          [s.id, s.name, s.anySite ? "any" : s.sites.join(" ")],
          s.tags,
        );
      }),
    [document.processes, q, tagFilter],
  );

  const listCount =
    kind === "stocks"
      ? stocks.length
      : kind === "sites"
        ? sites.length
        : processes.length;

  function switchKind(next: LibraryKind) {
    setLibraryKind(next);
    setNewId("");
    setNewName("");
    setIdTouched(false);
    setTagFilter(null);
    setTagsDialogOpen(false);
    setAddKey((k) => k + 1);
    clearSelection();
  }

  function resetAddForm() {
    setNewId("");
    setNewName("");
    setIdTouched(false);
  }

  function closeSheet() {
    clearSelection();
  }

  function openEntity(id: string) {
    if (kind === "stocks") selectStock(id);
    else if (kind === "sites") selectSite(id);
    else selectProcess(id);
  }

  function submitAdd(close: () => void) {
    const id = newId.trim();
    const name = newName.trim();
    if (!id || !name || existingEntityIds.has(id)) return;
    if (kind === "stocks") {
      const result = dispatch({ op: "stock.upsert", stock: { id, name } });
      if (result.ok) {
        openEntity(id);
        resetAddForm();
        close();
      }
      return;
    }
    if (kind === "sites") {
      const result = dispatch({ op: "site.upsert", site: { id, name } });
      if (result.ok) {
        openEntity(id);
        resetAddForm();
        close();
      }
      return;
    }
    const result = dispatch({
      op: "process.upsert",
      process: { id, name },
    });
    if (result.ok) {
      openEntity(id);
      resetAddForm();
      close();
    }
  }

  const tintClass = `inspector-tint-${kind}`;
  const isTable = density === "table";
  const rowKind = `row-hit-${kind}`;

  return (
    <div className="relative flex min-h-[70vh] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="view-toggle" role="group" aria-label="Board layout">
          <button
            type="button"
            className={density === "cards" ? "is-on" : ""}
            aria-pressed={density === "cards"}
            onClick={() => setDensity("cards")}
          >
            Cards
          </button>
          <button
            type="button"
            className={density === "table" ? "is-on" : ""}
            aria-pressed={density === "table"}
            onClick={() => setDensity("table")}
          >
            Table
          </button>
        </div>
      </div>

      <div className="flex border-b border-[#3d342a]">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            className={`kind-tab kind-${k.id} ${kind === k.id ? "is-on" : ""}`}
            onClick={() => switchKind(k.id)}
          >
            {k.label}
          </button>
        ))}
      </div>

      <AddReveal
        key={`${kind}-${addKey}`}
        label={kindMeta.add}
        tone={kindMeta.tone}
        onCancel={resetAddForm}
      >
        {(close) => (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              submitAdd(close);
            }}
          >
            <NameIdFields
              name={newName}
              id={newId}
              onNameChange={setNewName}
              onIdChange={setNewId}
              idTouched={idTouched}
              onIdTouched={setIdTouched}
              existingIds={existingEntityIds}
            />
            <Button
              type="submit"
              tone={kindMeta.tone}
              className="w-full"
              disabled={
                !newName.trim() ||
                !newId.trim() ||
                existingEntityIds.has(newId.trim())
              }
            >
              Create
            </Button>
          </form>
        )}
      </AddReveal>

      <div className="space-y-2">
        <p className="text-sm text-iron">Filter by</p>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Name, id, or tag"
          className="field"
          aria-label="Filter list"
        />
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
            <button
              type="button"
              className={`chip chip-sm chip-${kindMeta.tone} ${tagFilter === null ? "is-on" : ""}`}
              onClick={() => setTagFilter(null)}
            >
              All tags
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`chip chip-sm chip-${kindMeta.tone} ${tagFilter === tag ? "is-on" : ""}`}
                onClick={() =>
                  setTagFilter((cur) => (cur === tag ? null : tag))
                }
              >
                {tagNames.get(tag) ?? tag}
              </button>
            ))}
            {allTags.length === 0 && (
              <span className="text-sm text-iron">No {kindMeta.label.toLowerCase()} tags yet</span>
            )}
          </div>
          <Button
            tone={kindMeta.tone}
            className="btn-sm shrink-0"
            onClick={() => setTagsDialogOpen(true)}
          >
            + Add / Manage tags
          </Button>
        </div>
      </div>

      <TagsManageDialog
        kind={tagApplies}
        open={tagsDialogOpen}
        onClose={() => setTagsDialogOpen(false)}
      />

      {isTable && (
        <div className="hidden px-1 font-mono text-xs text-iron sm:grid sm:grid-cols-[minmax(8rem,1.4fr)_minmax(6rem,1fr)_minmax(5rem,1fr)_auto] sm:gap-3">
          <span>Name</span>
          <span>Id</span>
          <span>Detail</span>
          <span className="text-right">Edit</span>
        </div>
      )}

      <ul className={`board-list ${isTable ? "board-list-wide" : ""}`}>
        {listCount === 0 && (
          <li className="px-3 py-4 text-sm text-iron">
            {kind === "stocks" && "No stocks match. Add one to start a chain."}
            {kind === "sites" && "No sites match. Add a field, clamp, or mill."}
            {kind === "processes" &&
              "No processes match. Add one, then edit outputs in the inspector."}
          </li>
        )}

        {kind === "stocks" &&
          stocks.map((stock) =>
            isTable ? (
              <li key={stock.id}>
                <button
                  type="button"
                  className={`row-hit row-hit-table ${rowKind} ${selectedClass(kind, stock.id, selected)}`}
                  onClick={() => openEntity(stock.id)}
                >
                  <span className="font-medium">{stock.name}</span>
                  <span className="col-meta font-mono text-xs text-iron">
                    {stock.id}
                    {stock.ticker ? ` · ${stock.ticker}` : ""}
                  </span>
                  <span className="col-meta text-sm text-moss">
                    {stock.tags.length ? stock.tags.join(", ") : "—"}
                  </span>
                  <span className="justify-self-end text-sm text-brass">
                    Edit
                  </span>
                </button>
              </li>
            ) : (
              <li key={stock.id}>
                <button
                  type="button"
                  className={`row-hit row-hit-card ${rowKind} ${selectedClass(kind, stock.id, selected)}`}
                  onClick={() => openEntity(stock.id)}
                >
                  <span className="font-medium">{stock.name}</span>
                  <span className="font-mono text-xs text-iron">
                    {stock.id}
                    {stock.ticker ? ` · ${stock.ticker}` : ""}
                    {stock.tags.length ? ` · ${stock.tags.join(", ")}` : ""}
                  </span>
                </button>
              </li>
            ),
          )}

        {kind === "sites" &&
          sites.map((site) =>
            isTable ? (
              <li key={site.id}>
                <button
                  type="button"
                  className={`row-hit row-hit-table ${rowKind} ${selectedClass(kind, site.id, selected)}`}
                  onClick={() => openEntity(site.id)}
                >
                  <span className="font-medium">{site.name}</span>
                  <span className="col-meta font-mono text-xs text-iron">
                    {site.id}
                  </span>
                  <span className="col-meta text-sm text-pond">
                    {site.phases.length
                      ? site.phases.join(" / ")
                      : "no phases"}
                    {site.state.phase != null
                      ? ` · default ${String(site.state.phase)}`
                      : ""}
                  </span>
                  <span className="justify-self-end text-sm text-brass">
                    Edit
                  </span>
                </button>
              </li>
            ) : (
              <li key={site.id}>
                <button
                  type="button"
                  className={`row-hit row-hit-card ${rowKind} ${selectedClass(kind, site.id, selected)}`}
                  onClick={() => openEntity(site.id)}
                >
                  <span className="font-medium">{site.name}</span>
                  <span className="font-mono text-xs text-iron">
                    {site.id}
                    {site.state.phase != null
                      ? ` · ${String(site.state.phase)}`
                      : ""}
                    {site.phases.length
                      ? ` · ${site.phases.length} phases`
                      : ""}
                  </span>
                </button>
              </li>
            ),
          )}

        {kind === "processes" &&
          processes.map((process) =>
            isTable ? (
              <li key={process.id}>
                <button
                  type="button"
                  className={`row-hit row-hit-table ${rowKind} ${selectedClass(kind, process.id, selected)}`}
                  onClick={() => openEntity(process.id)}
                >
                  <span className="font-medium">{process.name}</span>
                  <span className="col-meta font-mono text-xs text-iron">
                    {process.id}
                  </span>
                  <span className="col-meta text-sm text-kiln">
                    {processSiteLabel(process)}
                    {" · "}
                    {process.outputs.length === 0
                      ? "no outputs"
                      : process.outputs
                          .map((o) => `${o.stock}←${String(o.amount)}`)
                          .join(", ")}
                  </span>
                  <span className="justify-self-end text-sm text-brass">
                    Edit
                  </span>
                </button>
              </li>
            ) : (
              <li key={process.id}>
                <button
                  type="button"
                  className={`row-hit row-hit-card ${rowKind} ${selectedClass(kind, process.id, selected)}`}
                  onClick={() => openEntity(process.id)}
                >
                  <span className="font-medium">{process.name}</span>
                  <span className="font-mono text-xs text-iron">
                    {process.id}
                    {processSiteLabel(process) !== "no site"
                      ? ` · ${processSiteLabel(process)}`
                      : ""}
                  </span>
                  <span className="text-sm text-kiln">
                    {process.outputs.length === 0
                      ? "no outputs yet"
                      : process.outputs.map((o) => o.stock).join(", ")}
                  </span>
                </button>
              </li>
            ),
          )}
      </ul>

      <button
        type="button"
        className={`sheet-backdrop ${sheetOpen ? "is-open" : ""}`}
        aria-label="Close editor"
        tabIndex={sheetOpen ? 0 : -1}
        onClick={closeSheet}
      />

      <aside
        id={sheetId}
        className={`board-sheet ${tintClass} ${sheetOpen ? "is-open" : ""}`}
        role="dialog"
        aria-modal={sheetOpen}
        aria-hidden={!sheetOpen}
        aria-label="Edit entity"
      >
        <EntityInspector onClose={closeSheet} />
      </aside>
    </div>
  );
}
