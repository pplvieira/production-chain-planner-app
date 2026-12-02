import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { listSeriesFields, seriesForField } from "@pcp/engine";
import { usePackStore } from "../usePackStore";
import { AddReveal } from "./AddReveal";
import { Button } from "./ui/Button";

type Widget = { id: string; field: string };

export function DashPanel() {
  const document = usePackStore((s) => s.document);
  const fields = useMemo(() => listSeriesFields(document), [document]);
  const [widgets, setWidgets] = useState<Widget[]>(() =>
    fields.includes("duration") ? [{ id: "w-duration", field: "duration" }] : [],
  );
  const [pick, setPick] = useState(
    fields.includes("duration") ? "duration" : (fields[0] ?? ""),
  );

  return (
    <div className="space-y-4">
      <p className="max-w-[52ch] text-sm text-iron">
        Each chart plots a numeric field that exists on processes in this pack —
        duration, or any custom number you defined.
      </p>

      <AddReveal label="+ Add chart" tone="brass">
        {(close) => (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!pick) return;
              setWidgets((prev) => [
                ...prev,
                { id: `w-${pick}-${prev.length}`, field: pick },
              ]);
              close();
            }}
          >
            <select
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              className="field"
            >
              {fields.length === 0 && (
                <option value="">No numeric fields</option>
              )}
              {fields.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <Button
              type="submit"
              tone="brass"
              className="w-full"
              disabled={!pick}
            >
              Add chart
            </Button>
          </form>
        )}
      </AddReveal>

      {widgets.length === 0 && (
        <p className="text-sm text-iron">
          Add a chart to compare process fields.
        </p>
      )}

      {widgets.map((widget) => {
        const data = seriesForField(document, widget.field);
        return (
          <section key={widget.id} className="border border-[#3d342a] bg-board p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-mono text-sm">{widget.field}</h2>
              <Button
                onClick={() =>
                  setWidgets((prev) => prev.filter((w) => w.id !== widget.id))
                }
              >
                Remove
              </Button>
            </div>
            {data.length === 0 ? (
              <p className="text-sm text-iron">No process has this field.</p>
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data}>
                    <CartesianGrid stroke="#3d342a" />
                    <XAxis dataKey="name" tick={{ fill: "#7a6e62", fontSize: 11 }} />
                    <YAxis tick={{ fill: "#7a6e62", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        background: "#241c14",
                        border: "1px solid #3d342a",
                        color: "#f0e4ce",
                      }}
                    />
                    <Bar dataKey="value" fill="#c9842a" radius={0} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
