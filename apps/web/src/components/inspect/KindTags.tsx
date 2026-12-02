import { useMemo, useState } from "react";
import type { TagAppliesTo } from "@pcp/schema";
import { AddReveal } from "../AddReveal";
import { Button, type ButtonTone } from "../ui/Button";
import { NameIdFields } from "../NameIdFields";
import { usePackStore } from "../../usePackStore";

const TONE: Record<TagAppliesTo, ButtonTone> = {
  stock: "moss",
  site: "pond",
  process: "kiln",
};

const CHIP: Record<TagAppliesTo, string> = {
  stock: "chip-moss",
  site: "chip-pond",
  process: "chip-kiln",
};

/** Kind-scoped tag toggles + create/remove for the library catalog. */
export function KindTags({
  kind,
  entityTags,
  onChange,
}: {
  kind: TagAppliesTo;
  entityTags: string[];
  onChange: (tags: string[]) => void;
}) {
  const document = usePackStore((s) => s.document);
  const dispatch = usePackStore((s) => s.dispatch);
  const [newId, setNewId] = useState("");
  const [newName, setNewName] = useState("");
  const [idTouched, setIdTouched] = useState(false);

  const catalog = document.tags.filter((t) => t.appliesTo === kind);
  const tone = TONE[kind];
  const chip = CHIP[kind];
  const existingIds = useMemo(
    () => new Set(document.tags.map((t) => t.id)),
    [document.tags],
  );

  function toggle(tagId: string) {
    const on = entityTags.includes(tagId);
    onChange(
      on ? entityTags.filter((t) => t !== tagId) : [...entityTags, tagId],
    );
  }

  function resetForm() {
    setNewId("");
    setNewName("");
    setIdTouched(false);
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-iron">Tags</p>
      <div className="flex flex-wrap gap-1">
        {catalog.map((tag) => {
          const on = entityTags.includes(tag.id);
          return (
            <button
              key={tag.id}
              type="button"
              className={`chip chip-sm ${chip} ${on ? "is-on" : ""}`}
              onClick={() => toggle(tag.id)}
              title={`Toggle ${tag.name}`}
            >
              {tag.name}
            </button>
          );
        })}
        {catalog.length === 0 && (
          <span className="text-sm text-iron">No {kind} tags yet</span>
        )}
      </div>

      {entityTags
        .filter((id) => !catalog.some((t) => t.id === id))
        .map((id) => (
          <p key={id} className="font-mono text-xs text-iron">
            orphan tag: {id}
            <button
              type="button"
              className="ml-2 text-ember"
              onClick={() => onChange(entityTags.filter((t) => t !== id))}
            >
              remove
            </button>
          </p>
        ))}

      <AddReveal
        label="+ Add tag"
        tone={tone}
        buttonClassName="btn-sm"
        onCancel={resetForm}
      >
        {(close) => (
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
              if (!entityTags.includes(id)) onChange([...entityTags, id]);
              resetForm();
              close();
            }}
          >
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
              disabled={
                !newName.trim() ||
                !newId.trim() ||
                existingIds.has(newId.trim())
              }
            >
              Create tag
            </Button>
          </form>
        )}
      </AddReveal>

      {catalog.length > 0 && (
        <details className="text-xs text-iron">
          <summary className="cursor-pointer">Manage catalog</summary>
          <ul className="mt-1 space-y-1">
            {catalog.map((tag) => (
              <li
                key={tag.id}
                className="flex items-center justify-between gap-2"
              >
                <span className="font-mono">
                  {tag.id}
                  {tag.name !== tag.id ? ` · ${tag.name}` : ""}
                </span>
                <button
                  type="button"
                  className="text-ember"
                  onClick={() => dispatch({ op: "tag.remove", id: tag.id })}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
