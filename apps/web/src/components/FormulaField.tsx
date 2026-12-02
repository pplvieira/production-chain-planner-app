import { useMemo, useState } from "react";
import { formulaCompletions } from "@pcp/engine";
import type { GameDocument } from "@pcp/schema";

type Props = {
  value: string;
  onChange: (value: string) => void;
  onCommit?: (value: string) => void;
  document: GameDocument;
  siteTypeId?: string;
  placeholder?: string;
  className?: string;
  mono?: boolean;
};

export function FormulaField({
  value,
  onChange,
  onCommit,
  document,
  siteTypeId,
  placeholder = "number or formula",
  className = "",
  mono = true,
}: Props) {
  const [open, setOpen] = useState(false);
  const completions = useMemo(
    () => formulaCompletions(document, siteTypeId),
    [document, siteTypeId],
  );

  const filter = value.includes(".")
    ? value.slice(Math.max(0, value.lastIndexOf(" ") + 1))
    : value.trim();

  const suggestions = completions.filter((c) => {
    if (!filter) return c.group === "random" || c.group === "functions" || c.group === "paths";
    const q = filter.toLowerCase();
    return (
      c.insert.toLowerCase().includes(q) || c.label.toLowerCase().includes(q)
    );
  }).slice(0, 10);

  function insert(text: string) {
    onChange(text);
    onCommit?.(text);
    setOpen(false);
  }

  return (
    <div className="relative">
      <input
        className={`field ${mono ? "font-mono text-sm" : ""} ${className}`}
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          window.setTimeout(() => setOpen(false), 120);
          onCommit?.(value);
        }}
        aria-autocomplete="list"
        aria-expanded={open}
      />
      {open && suggestions.length > 0 && (
        <ul
          className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto border border-[#3d342a] bg-pit py-1 text-sm shadow-lg"
          role="listbox"
        >
          {suggestions.map((s) => (
            <li key={`${s.group}-${s.insert}`}>
              <button
                type="button"
                className="block w-full px-3 py-1.5 text-left hover:bg-board"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insert(s.insert)}
              >
                <span className="font-mono text-brass">{s.insert}</span>
                <span className="mt-0.5 block text-xs text-iron">{s.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
