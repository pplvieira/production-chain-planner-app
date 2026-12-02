import type { RecipeLineParts } from "@/features/visualization/recipeFormat";
import {
  formatDuration,
  formatInputs,
  PER_TARGET_SUFFIX,
  RECIPE_JOIN,
  RECIPE_MULTIPLY,
  type RecipeAmountPart,
} from "@/features/visualization/recipeFormat";
import { cn } from "@/lib/utils";

interface RecipeLineListProps {
  lines: RecipeLineParts[];
  onItemTickClick: (itemId: string) => void;
  onBuildingTickClick: (buildingId: string) => void;
  emptyMessage?: string;
}

function TickButton({
  ticker,
  onClick,
}: {
  ticker: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="font-mono text-primary underline-offset-2 hover:underline focus:outline-none focus:ring-1 focus:ring-ring rounded-sm"
    >
      {ticker}
    </button>
  );
}

function AmountTicker({
  amount,
  ticker,
  perTarget,
  onTickClick,
}: {
  amount: number;
  ticker: string;
  perTarget: boolean;
  onTickClick: () => void;
}) {
  return (
    <span className="inline-flex shrink-0 items-baseline">
      {amount}
      {RECIPE_MULTIPLY}
      <TickButton ticker={ticker} onClick={onTickClick} />
      {perTarget && <span>{PER_TARGET_SUFFIX}</span>}
    </span>
  );
}

function AmountPartsCell({
  parts,
  prefix,
  onItemTickClick,
}: {
  parts: RecipeAmountPart[];
  prefix?: string;
  onItemTickClick: (itemId: string) => void;
}) {
  if (parts.length === 0) {
    return prefix ? <span className="shrink-0">{prefix}</span> : null;
  }

  return (
    <span className="inline-flex flex-nowrap items-baseline">
      {prefix && <span className="shrink-0">{prefix}</span>}
      {parts.map((part, idx) => (
        <span
          key={`${part.itemId}-${part.perTarget}-${idx}`}
          className="inline-flex shrink-0 items-baseline"
        >
          {idx > 0 && RECIPE_JOIN}
          <AmountTicker
            amount={part.amount}
            ticker={part.ticker}
            perTarget={part.perTarget}
            onTickClick={() => onItemTickClick(part.itemId)}
          />
        </span>
      ))}
    </span>
  );
}

function InputsCell({
  inputs,
  onItemTickClick,
}: {
  inputs: RecipeLineParts["inputs"];
  onItemTickClick: (itemId: string) => void;
}) {
  return (
    <AmountPartsCell parts={inputs} onItemTickClick={onItemTickClick} />
  );
}

function OutputsCell({
  outputs,
  fixedDuration,
  perTargetDuration,
  onItemTickClick,
}: {
  outputs: RecipeLineParts["outputs"];
  fixedDuration: number;
  perTargetDuration: number;
  onItemTickClick: (itemId: string) => void;
}) {
  return (
    <span className="inline-flex flex-nowrap items-baseline">
      <AmountPartsCell
        parts={outputs}
        prefix="-> "
        onItemTickClick={onItemTickClick}
      />
      <span className="shrink-0">
        {" "}
        {formatDuration(fixedDuration, perTargetDuration)}
      </span>
    </span>
  );
}

function RecipeLineRow({
  parts,
  leftWidth,
  onItemTickClick,
  onBuildingTickClick,
}: {
  parts: RecipeLineParts;
  leftWidth: number;
  onItemTickClick: (itemId: string) => void;
  onBuildingTickClick: (buildingId: string) => void;
}) {
  return (
    <tr className="font-mono text-sm leading-6">
      <td
        className="whitespace-nowrap py-0.5 pr-1 text-right align-baseline"
        style={{ minWidth: `${leftWidth}ch`, width: `${leftWidth}ch` }}
      >
        <InputsCell inputs={parts.inputs} onItemTickClick={onItemTickClick} />
      </td>
      <td className="whitespace-nowrap px-0.5 align-baseline">
        <span className="inline-flex shrink-0 items-baseline">
          @{" "}
          {parts.building ? (
            <TickButton
              ticker={parts.building.ticker}
              onClick={() => onBuildingTickClick(parts.building!.id)}
            />
          ) : (
            "---"
          )}
        </span>
      </td>
      <td className="whitespace-nowrap py-0.5 align-baseline">
        <OutputsCell
          outputs={parts.outputs}
          fixedDuration={parts.fixedDuration}
          perTargetDuration={parts.perTargetDuration}
          onItemTickClick={onItemTickClick}
        />
      </td>
    </tr>
  );
}

export function RecipeLineList({
  lines,
  onItemTickClick,
  onBuildingTickClick,
  emptyMessage = "No recipes to display.",
}: RecipeLineListProps) {
  if (lines.length === 0) {
    return <p className={cn("text-sm text-muted-foreground")}>{emptyMessage}</p>;
  }

  const leftWidth = Math.max(...lines.map((p) => formatInputs(p.inputs).length), 1);

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <tbody>
          {lines.map((parts, idx) => (
            <RecipeLineRow
              key={`${parts.building?.id ?? "none"}-${idx}`}
              parts={parts}
              leftWidth={leftWidth}
              onItemTickClick={onItemTickClick}
              onBuildingTickClick={onBuildingTickClick}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
