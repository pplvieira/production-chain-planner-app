import { toKebabId } from "@pcp/engine";

/** Name first; kebab id auto-fills until the user edits it. */
export function NameIdFields({
  name,
  id,
  onNameChange,
  onIdChange,
  idTouched,
  onIdTouched,
  existingIds,
  namePlaceholder = "Name",
  idPlaceholder = "kebab-id",
  autoFocusName = true,
}: {
  name: string;
  id: string;
  onNameChange: (name: string) => void;
  onIdChange: (id: string) => void;
  idTouched: boolean;
  onIdTouched: (touched: boolean) => void;
  existingIds: Iterable<string>;
  namePlaceholder?: string;
  idPlaceholder?: string;
  autoFocusName?: boolean;
}) {
  const used = existingIds instanceof Set ? existingIds : new Set(existingIds);
  const trimmedId = id.trim();
  const duplicate = trimmedId !== "" && used.has(trimmedId);
  const suggested = name.trim() ? toKebabId(name) : "";

  return (
    <div className="space-y-2">
      <label className="block space-y-1">
        <span className="text-xs text-iron">Name</span>
        <input
          className="field"
          value={name}
          placeholder={namePlaceholder}
          required
          autoFocus={autoFocusName}
          onChange={(e) => {
            const next = e.target.value;
            onNameChange(next);
            if (!idTouched) onIdChange(next.trim() ? toKebabId(next) : "");
          }}
        />
      </label>
      <label className="block space-y-1">
        <span className="text-xs text-iron">Id</span>
        <input
          className={`field font-mono ${duplicate ? "field-warn" : ""}`}
          value={id}
          placeholder={idPlaceholder}
          required
          onChange={(e) => {
            onIdTouched(true);
            onIdChange(e.target.value);
          }}
        />
      </label>
      {duplicate && (
        <p className="text-xs text-ember">
          Id “{trimmedId}” is already used. Pick another or edit the name.
        </p>
      )}
      {idTouched && suggested && suggested !== trimmedId && (
        <button
          type="button"
          className="text-xs text-brass underline-offset-2 hover:underline"
          onClick={() => {
            onIdChange(suggested);
            onIdTouched(false);
          }}
        >
          Reset id from name ({suggested})
        </button>
      )}
    </div>
  );
}
