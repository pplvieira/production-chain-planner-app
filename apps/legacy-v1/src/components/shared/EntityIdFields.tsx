import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  applyCustomIdToDraft,
  applyIdLinkedToDraft,
  applyNameToDraft,
  type NamedEntityDraft,
} from "@/lib/entityId";

interface EntityIdFieldsProps<T extends NamedEntityDraft> {
  draft: T;
  loadedId: string;
  siblingIds: string[];
  nameLabel?: string;
  onChange: (next: T) => void;
}

export function EntityIdFields<T extends NamedEntityDraft>({
  draft,
  loadedId,
  siblingIds,
  nameLabel = "Name",
  onChange,
}: EntityIdFieldsProps<T>) {
  return (
    <>
      <div className="space-y-2">
        <Label>{nameLabel}</Label>
        <Input
          value={draft.name}
          onChange={(e) =>
            onChange(applyNameToDraft(draft, e.target.value, siblingIds, loadedId))
          }
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="entity-id">ID</Label>
          <div className="flex items-center gap-2">
            <Checkbox
              id="entity-id-linked"
              checked={draft.idLinkedToName}
              onCheckedChange={(checked) =>
                onChange(
                  applyIdLinkedToDraft(
                    draft,
                    checked === true,
                    siblingIds,
                    loadedId,
                  ),
                )
              }
            />
            <Label htmlFor="entity-id-linked" className="text-sm font-normal">
              Link ID to name
            </Label>
          </div>
        </div>
        <Input
          id="entity-id"
          value={draft.id}
          disabled={draft.idLinkedToName}
          onChange={(e) =>
            onChange(applyCustomIdToDraft(draft, e.target.value))
          }
          placeholder="kebab-case-id"
        />
        <p className="text-xs text-muted-foreground">
          {draft.idLinkedToName
            ? "Derived from the name (lowercase kebab-case). Uncheck to set a custom ID."
            : "Custom ID — changing the name will not update this ID."}
        </p>
      </div>
    </>
  );
}
