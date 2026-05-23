import type { RecipeLineParts } from "@/features/visualization/recipeFormat";
import {
  formatInputs,
  RECIPE_JOIN,
  RECIPE_MULTIPLY,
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
  onTickClick,
}: {
  amount: number;
  ticker: string;
  onTickClick: () => void;
}) {
  return (
    <span className="inline-flex shrink-0 items-baseline">
      {amount}
      {RECIPE_MULTIPLY}
      <TickButton ticker={ticker} onClick={onTickClick} />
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
    <span className="inline-flex flex-nowrap items-baseline">
      {inputs.map((ing, idx) => (
        <span key={`in-${ing.itemId}-${idx}`} className="inline-flex shrink-0 items-baseline">
          {idx > 0 && RECIPE_JOIN}
          <AmountTicker
            amount={ing.amount}
            ticker={ing.ticker}
            onTickClick={() => onItemTickClick(ing.itemId)}
          />
        </span>
      ))}
    </span>
  );
}

function OutputsCell({
  outputs,
  duration,
  onItemTickClick,
}: {
  outputs: RecipeLineParts["outputs"];
  duration: number;
  onItemTickClick: (itemId: string) => void;
}) {
  return (
    <span className="inline-flex flex-nowrap items-baseline">
      <span className="shrink-0">-&gt; </span>
      {outputs.map((out, idx) => (
        <span key={`out-${out.itemId}-${idx}`} className="inline-flex shrink-0 items-baseline">
          {idx > 0 && RECIPE_JOIN}
          <AmountTicker
            amount={out.amount}
            ticker={out.ticker}
            onTickClick={() => onItemTickClick(out.itemId)}
          />
        </span>
      ))}
      <span className="shrink-0"> ({duration}s)</span>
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
          duration={parts.duration}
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
