import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { TagAppliesTo } from "@pcp/schema";
import { usePackStore } from "../usePackStore";
import { Button, type ButtonTone } from "./ui/Button";
import { NameIdFields } from "./NameIdFields";

const TONE: Record<TagAppliesTo, ButtonTone> = {
  stock: "moss",
  site: "pond",
  process: "kiln",
};

const LABEL: Record<TagAppliesTo, string> = {
  stock: "Stock",
  site: "Site",
  process: "Process",
};

const TINT: Record<TagAppliesTo, string> = {
  stock: "mini-dialog-moss",
  site: "mini-dialog-pond",
  process: "mini-dialog-kiln",
};

/** Catalog editor for one kind — create, rename, delete tags. */
export function TagsManageDialog({
  kind,
  open,
  onClose,
}: {
  kind: TagAppliesTo;
  open: boolean;
  onClose: () => void;
}) {
  const document = usePackStore((s) => s.document);
  const dispatch = usePackStore((s) => s.dispatch);
  const [newId, setNewId] = useState("");
  const [newName, setNewName] = useState("");
  const [idTouched, setIdTouched] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const catalog = document.tags
    .filter((t) => t.appliesTo === kind)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  const existingIds = useMemo(
    () => new Set(document.tags.map((t) => t.id)),
    [document.tags],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setNewId("");
      setNewName("");
      setIdTouched(false);
      setEditingId(null);
      setEditName("");
    }
  }, [open, kind]);

  if (!open) return null;

  const tone = TONE[kind];
  const canAdd = newName.trim() !== "" && newId.trim() !== "" && !existingIds.has(newId.trim());

  return createPortal(
    <div className="mini-dialog-root" role="presentation">
      <button
        type="button"
        className="mini-dialog-backdrop"
        aria-label="Close tags dialog"
        onClick={onClose}
      />
      <div
        className={`mini-dialog ${TINT[kind]}`}
        role="dialog"
        aria-modal="true"
        aria-label={`${LABEL[kind]} tags`}
      >
        <header className="mini-dialog-head">
          <div>
            <p className="text-xs text-iron">Manage tags</p>
            <p className="font-medium leading-tight">{LABEL[kind]} tags</p>
          </div>
          <Button type="button" className="btn-sm" onClick={onClose}>
            Close
          </Button>
        </header>

        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const id = newId.trim();
            const name = newName.trim();
            if (!id || !name || existingIds.has(id)) return;
            const result = dispatch({
              op: "tag.upsert",
              tag: { id, name, appliesTo: kind },
            });
            if (!result.ok) return;
            setNewId("");
            setNewName("");
            setIdTouched(false);
          }}
        >
          <p className="text-xs text-iron">Add tag</p>
          <NameIdFields
            name={newName}
            id={newId}
            onNameChange={setNewName}
            onIdChange={setNewId}
            idTouched={idTouched}
            onIdTouched={setIdTouched}
            existingIds={existingIds}
            namePlaceholder="Display name"
          />
          <Button
            type="submit"
            tone={tone}
            className="btn-sm w-full"
            disabled={!canAdd}
          >
            + Add tag
          </Button>
        </form>

        <div className="space-y-1">
          <p className="text-xs text-iron">Catalog</p>
          <ul className="mini-dialog-list">
            {catalog.length === 0 && (
              <li className="px-2 py-2 text-sm text-iron">No tags yet.</li>
            )}
            {catalog.map((tag) => (
              <li key={tag.id} className="mini-dialog-row">
                {editingId === tag.id ? (
                  <form
                    className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const name = editName.trim();
                      if (!name) return;
                      dispatch({
                        op: "tag.upsert",
                        tag: { ...tag, name },
                      });
                      setEditingId(null);
                      setEditName("");
                    }}
                  >
                    <input
                      className="field flex-1"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      autoFocus
                    />
                    <Button type="submit" tone={tone} className="btn-sm">
                      Save
                    </Button>
                    <Button
                      type="button"
                      className="btn-sm"
                      onClick={() => {
                        setEditingId(null);
                        setEditName("");
                      }}
                    >
                      Cancel
                    </Button>
                  </form>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{tag.name}</p>
                      <p className="truncate font-mono text-xs text-iron">
                        {tag.id}
                      </p>
                    </div>
                    <Button
                      type="button"
                      className="btn-sm"
                      onClick={() => {
                        setEditingId(tag.id);
                        setEditName(tag.name);
                      }}
                    >
                      Rename
                    </Button>
                    <Button
                      type="button"
                      tone="ember"
                      className="btn-sm"
                      onClick={() =>
                        dispatch({ op: "tag.remove", id: tag.id })
                      }
                    >
                      Delete
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>,
    globalThis.document.body,
  );
}
