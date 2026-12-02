import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { scheduledDuration } from "@pcp/engine";
import {
  processFitsSiteType,
  processNeedsSite,
  type GameDocument,
  type Scalar,
  type Scenario,
  type SiteInstance,
} from "@pcp/schema";
import { ListPlus, Repeat, Trash2 } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { usePackStore } from "../usePackStore";
import { AddReveal } from "./AddReveal";
import { Button } from "./ui/Button";

const LINE_COLORS = [
  "#c9842a",
  "#5c8a62",
  "#4a7d8c",
  "#b5523a",
  "#f0e4ce",
  "#8b6914",
  "#6b8e9f",
  "#a67c52",
];
const PLAY_PRESETS = [1, 6, 12, 24, 48] as const;

/** Display / edit piles at milli precision (avoids float noise like 60.160000000000025). */
function roundPile(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 1000) / 1000;
}

function pileColor(key: string, keys: string[]): string {
  const i = keys.indexOf(key);
  return LINE_COLORS[(i >= 0 ? i : 0) % LINE_COLORS.length]!;
}

export function RunPanel() {
  const document = usePackStore((s) => s.document);
  const scenario = usePackStore((s) => s.scenario);
  const scenarios = usePackStore((s) => s.scenarios);
  const activeScenarioId = usePackStore((s) => s.activeScenarioId);
  const selectedSiteInstanceId = usePackStore((s) => s.selectedSiteInstanceId);
  const dispatchScenario = usePackStore((s) => s.dispatchScenario);
  const selectSiteInstance = usePackStore((s) => s.selectSiteInstance);
  const setActiveScenario = usePackStore((s) => s.setActiveScenario);
  const addScenario = usePackStore((s) => s.addScenario);
  const renameScenario = usePackStore((s) => s.renameScenario);
  const removeScenario = usePackStore((s) => s.removeScenario);

  const [playSteps, setPlaySteps] = useState(24);
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(scenario.name);
  /** Stocks shown on the history plot — toggled by clicking pile rows. */
  const [plotKeys, setPlotKeys] = useState<string[]>([]);
  /** Normalize each series to its own 0–1 range so small and large piles share the pane. */
  const [independentScale, setIndependentScale] = useState(false);

  const selectedInstance =
    scenario.sites.find((s) => s.id === selectedSiteInstanceId) ?? null;
  const selectedType = selectedInstance
    ? document.sites.find((s) => s.id === selectedInstance.type)
    : undefined;

  const pileKeys = useMemo(() => {
    const keys = new Set<string>([
      ...Object.keys(scenario.piles),
      ...document.stocks.map((s) => s.id),
      ...scenario.history.flatMap((h) => Object.keys(h.piles)),
    ]);
    return [...keys].sort();
  }, [document.stocks, scenario.history, scenario.piles]);

  useEffect(() => {
    setPlotKeys((prev) => prev.filter((k) => pileKeys.includes(k)));
  }, [pileKeys]);

  /** One point per clock — last write wins (guards legacy duplicate starts). */
  const chartData = useMemo(() => {
    const byClock = new Map<number, Record<string, number>>();
    for (const point of scenario.history) {
      byClock.set(point.clock, { clock: point.clock, ...point.piles });
    }
    const rows = [...byClock.entries()]
      .sort(([a], [b]) => a - b)
      .map(([, row]) => row);
    if (!independentScale || plotKeys.length === 0) return rows;

    const ranges = new Map<string, { min: number; max: number }>();
    for (const key of plotKeys) {
      let min = Infinity;
      let max = -Infinity;
      for (const row of rows) {
        const v = row[key];
        if (typeof v !== "number" || !Number.isFinite(v)) continue;
        min = Math.min(min, v);
        max = Math.max(max, v);
      }
      if (!Number.isFinite(min)) {
        min = 0;
        max = 0;
      }
      ranges.set(key, { min, max });
    }

    return rows.map((row) => {
      const out: Record<string, number> = { clock: row.clock as number };
      for (const key of plotKeys) {
        const raw = typeof row[key] === "number" ? row[key]! : 0;
        const range = ranges.get(key)!;
        const span = range.max - range.min;
        out[key] = span < 1e-12 ? 0.5 : (raw - range.min) / span;
        out[`${key}__raw`] = raw;
      }
      return out;
    });
  }, [independentScale, plotKeys, scenario.history]);

  function togglePlotKey(stock: string) {
    setPlotKeys((prev) =>
      prev.includes(stock) ? prev.filter((k) => k !== stock) : [...prev, stock],
    );
  }

  const [spawnQuery, setSpawnQuery] = useState("");
  const [spawnTag, setSpawnTag] = useState<string | null>(null);

  const siteTags = useMemo(
    () =>
      document.tags
        .filter((t) => t.appliesTo === "site")
        .map((t) => t.id)
        .sort(),
    [document.tags],
  );

  const spawnCandidates = useMemo(() => {
    const q = spawnQuery.trim().toLowerCase();
    return document.sites.filter((s) => {
      if (spawnTag && !s.tags.includes(spawnTag)) return false;
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [document.sites, spawnQuery, spawnTag]);

  const empty = scenario.sites.length === 0;
  const safePlay = Math.max(1, Math.min(9999, Math.trunc(playSteps) || 1));
  const siteLessProcesses = useMemo(
    () => document.processes.filter((p) => !processNeedsSite(p)),
    [document.processes],
  );

  function setInstanceState(id: string, key: string, value: Scalar) {
    dispatchScenario({
      op: "scenario.setSiteState",
      id,
      key,
      value,
    });
  }

  return (
    <div className="space-y-5">
      <section className="border border-[#3d342a] bg-board p-4">
        <p className="text-sm text-iron">Scenario</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select
            className="field min-w-[10rem] flex-1"
            value={activeScenarioId}
            onChange={(e) => {
              setRenaming(false);
              setActiveScenario(e.target.value);
            }}
            aria-label="Active scenario"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <Button
            onClick={() => {
              setDraftName(scenario.name);
              setRenaming((v) => !v);
            }}
          >
            Rename
          </Button>
          <Button tone="brass" onClick={() => addScenario()}>
            New run
          </Button>
          <Button
            disabled={scenarios.length <= 1}
            title={
              scenarios.length <= 1
                ? "Keep at least one scenario"
                : "Delete this scenario"
            }
            onClick={() => removeScenario(activeScenarioId)}
          >
            Delete run
          </Button>
        </div>
        {renaming && (
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              renameScenario(activeScenarioId, draftName);
              setRenaming(false);
            }}
          >
            <input
              className="field flex-1"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              aria-label="Scenario name"
            />
            <Button type="submit" tone="brass">
              Save name
            </Button>
          </form>
        )}
        <p className="mt-2 max-w-[52ch] text-sm text-iron">
          Each scenario has its own fields, piles, and clock. Board types only
          supply defaults when you spawn.
        </p>
      </section>

      <section className="border border-[#3d342a] bg-board p-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-iron">Clock</p>
            <p className="font-display text-5xl leading-none tabular-nums text-brass">
              t = {scenario.clock}
            </p>
          </div>
          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            <div className="flex flex-wrap gap-2">
              <Button
                tone="brass"
                onClick={() => dispatchScenario({ op: "scenario.step" })}
              >
                Step
              </Button>
              <Button onClick={() => dispatchScenario({ op: "scenario.reset" })}>
                Reset run
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-iron">Play</span>
              <div className="flex flex-wrap gap-1">
                {PLAY_PRESETS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`chip ${playSteps === n ? "is-on" : ""}`}
                    onClick={() => setPlaySteps(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-1">
                <span className="sr-only">Custom steps</span>
                <input
                  className="field w-20 font-mono"
                  type="number"
                  min={1}
                  max={9999}
                  value={playSteps}
                  onChange={(e) => setPlaySteps(Number(e.target.value))}
                  aria-label="Steps to play"
                />
              </label>
              <Button
                tone="brass"
                onClick={() =>
                  dispatchScenario({ op: "scenario.play", steps: safePlay })
                }
              >
                Play {safePlay}
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
          {pileKeys.slice(0, 8).map((stock) => (
            <div key={stock}>
              <p className="font-mono text-xs text-iron">{stock}</p>
              <p className="font-display text-2xl tabular-nums">
                {formatNum(scenario.piles[stock] ?? 0)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {empty && (
        <p className="max-w-[48ch] text-sm text-iron">
          Spawn a wheat field or clamp to start a run. Spawned sites are
          independent instances — editing them here never changes the Board
          type.
        </p>
      )}

      <AddReveal
        label="+ Spawn site"
        tone="pond"
        onCancel={() => {
          setSpawnQuery("");
          setSpawnTag(null);
        }}
      >
        {(close) => (
          <div className="space-y-2">
            <input
              className="field"
              value={spawnQuery}
              onChange={(e) => setSpawnQuery(e.target.value)}
              placeholder="Search site types"
              autoFocus
            />
            {siteTags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  className={`chip chip-sm chip-pond ${spawnTag === null ? "is-on" : ""}`}
                  onClick={() => setSpawnTag(null)}
                >
                  All tags
                </button>
                {siteTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={`chip chip-sm chip-pond ${spawnTag === tag ? "is-on" : ""}`}
                    onClick={() =>
                      setSpawnTag((cur) => (cur === tag ? null : tag))
                    }
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
            <ul className="run-site-list">
              {spawnCandidates.length === 0 && (
                <li className="px-3 py-2 text-sm text-iron">No site types match.</li>
              )}
              {spawnCandidates.map((site) => (
                <li key={site.id}>
                  <button
                    type="button"
                    className="row-hit row-hit-compact"
                    onClick={() => {
                      dispatchScenario({
                        op: "scenario.spawnSite",
                        type: site.id,
                      });
                      close();
                    }}
                  >
                    <span className="font-medium">{site.name}</span>
                    <span className="ml-2 font-mono text-xs text-iron">
                      {site.id}
                      {site.tags.length ? ` · ${site.tags.join(", ")}` : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </AddReveal>

      {scenario.sites.length > 0 && (
        <section className="space-y-2">
          <p className="text-sm text-iron">Sites in this run</p>
          <p className="text-xs text-iron">
            One job at a time per site. Queue recipes in order; turn Loop on to
            re-append each finished job forever.
          </p>
          <ul className="run-site-list run-site-list-tall space-y-1 p-1">
            {scenario.sites.map((site) => (
              <SiteRunCard
                key={site.id}
                site={site}
                document={document}
                scenario={scenario}
                selected={selectedSiteInstanceId === site.id}
                looping={scenario.loopingSites.includes(site.id)}
                onSelect={() => selectSiteInstance(site.id)}
                onRemove={() =>
                  dispatchScenario({
                    op: "scenario.removeSite",
                    id: site.id,
                  })
                }
                onToggleLoop={(loop) =>
                  dispatchScenario({
                    op: "scenario.setSiteLoop",
                    id: site.id,
                    loop,
                  })
                }
                onEnqueue={(processId, durationOverride) =>
                  dispatchScenario({
                    op: "scenario.enqueue",
                    processId,
                    siteInstanceId: site.id,
                    ...(durationOverride !== undefined
                      ? { durationOverride }
                      : {}),
                  })
                }
                onCancelQueue={(id) =>
                  dispatchScenario({ op: "scenario.cancelQueue", id })
                }
              />
            ))}
          </ul>
        </section>
      )}

      {selectedInstance && (
        <InstanceStatePanel
          instance={selectedInstance}
          phases={selectedType?.phases ?? []}
          allowedKeys={allowedStateKeys(document, selectedType?.id)}
          onSetState={setInstanceState}
        />
      )}

      {!selectedInstance && scenario.sites.length > 0 && (
        <p className="text-sm text-iron">
          Select a site above to inspect and edit its live state.
        </p>
      )}

      <section className="space-y-3 border border-[#3d342a] bg-board p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm text-iron">Piles</p>
          <p className="text-xs text-iron">
            Click a name to show or hide it on the history plot
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {pileKeys.map((stock) => {
            const plotted = plotKeys.includes(stock);
            return (
              <div
                key={stock}
                className={`flex items-center gap-2 rounded-sm border px-1.5 py-1 ${
                  plotted
                    ? "border-brass/70 bg-brass/10"
                    : "border-transparent"
                }`}
              >
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  aria-pressed={plotted}
                  title={
                    plotted
                      ? `Hide ${stock} on plot`
                      : `Show ${stock} on plot`
                  }
                  onClick={() => togglePlotKey(stock)}
                >
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      background: plotted
                        ? pileColor(stock, plotKeys)
                        : "#3d342a",
                    }}
                    aria-hidden
                  />
                  <span className="truncate font-mono text-xs text-iron">
                    {stock}
                  </span>
                </button>
                <input
                  className="field min-w-0 flex-1 font-mono"
                  type="number"
                  min={0}
                  step={0.001}
                  value={roundPile(scenario.piles[stock] ?? 0)}
                  onChange={(e) => {
                    const amount = roundPile(Number(e.target.value));
                    if (!Number.isFinite(amount) || amount < 0) return;
                    dispatchScenario({
                      op: "scenario.setPile",
                      stock,
                      amount,
                    });
                  }}
                />
              </div>
            );
          })}
        </div>
      </section>

      {siteLessProcesses.length > 0 && (
        <section className="space-y-2 border border-[#3d342a] bg-board p-4">
          <p className="text-sm text-iron">Site-less processes</p>
          <p className="text-xs text-iron">
            These recipes have no site type — start them directly.
          </p>
          <div className="flex flex-wrap gap-2">
            {siteLessProcesses.map((p) => (
              <Button
                key={p.id}
                tone="kiln"
                onClick={() =>
                  dispatchScenario({
                    op: "scenario.start",
                    processId: p.id,
                  })
                }
              >
                Start {p.name}
              </Button>
            ))}
          </div>
        </section>
      )}

      <section className="border border-[#3d342a] bg-board p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-iron">Pile history</p>
          <label className="flex items-center gap-2 text-xs text-iron">
            <input
              type="checkbox"
              checked={independentScale}
              onChange={(e) => setIndependentScale(e.target.checked)}
            />
            Independent Y scales
          </label>
        </div>
        {chartData.length === 0 ? (
          <p className="text-sm text-iron">
            Step or Play to record history. Scheduling a process does not plot.
          </p>
        ) : plotKeys.length === 0 ? (
          <p className="text-sm text-iron">
            Click pile names above to choose what to plot.
          </p>
        ) : (
          <div className="h-96 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid stroke="#3d342a" strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  dataKey="clock"
                  domain={["dataMin", "dataMax"]}
                  allowDecimals={false}
                  stroke="#7a6e62"
                  tick={{ fill: "#7a6e62", fontSize: 12 }}
                />
                <YAxis
                  stroke="#7a6e62"
                  tick={{ fill: "#7a6e62", fontSize: 12 }}
                  domain={independentScale ? [0, 1] : ["auto", "auto"]}
                  tickFormatter={
                    independentScale
                      ? () => ""
                      : (v: number) => String(roundPile(Number(v)))
                  }
                  width={independentScale ? 28 : 48}
                />
                <Tooltip
                  contentStyle={{
                    background: "#241c14",
                    border: "1px solid #3d342a",
                    color: "#f0e4ce",
                  }}
                  formatter={(value, name, item) => {
                    const key = String(name);
                    const payload = item?.payload as
                      | Record<string, number>
                      | undefined;
                    const raw = payload?.[`${key}__raw`];
                    const shown =
                      typeof raw === "number"
                        ? raw
                        : typeof value === "number"
                          ? value
                          : value;
                    return [
                      typeof shown === "number" ? roundPile(shown) : shown,
                      key,
                    ];
                  }}
                  labelFormatter={(label) => `t = ${label}`}
                />
                <Legend />
                {plotKeys.map((key) => (
                  <Line
                    key={key}
                    type="monotone"
                    dataKey={key}
                    name={key}
                    stroke={pileColor(key, plotKeys)}
                    dot={false}
                    strokeWidth={2}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}

function SiteRunCard({
  site,
  document,
  scenario,
  selected,
  looping,
  onSelect,
  onRemove,
  onToggleLoop,
  onEnqueue,
  onCancelQueue,
}: {
  site: SiteInstance;
  document: GameDocument;
  scenario: Scenario;
  selected: boolean;
  looping: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onToggleLoop: (loop: boolean) => void;
  onEnqueue: (processId: string, durationOverride?: number) => void;
  onCancelQueue: (id: string) => void;
}) {
  const [processQuery, setProcessQuery] = useState("");
  const [queueOpen, setQueueOpen] = useState(false);
  const [idleTicks, setIdleTicks] = useState(1);

  const running = scenario.jobs.filter((j) => j.siteInstanceId === site.id);
  const queued = scenario.queue.filter((q) => q.siteInstanceId === site.id);
  const scheduleEmpty = running.length === 0 && queued.length === 0;

  const recipes = useMemo(() => {
    const q = processQuery.trim().toLowerCase();
    return document.processes.filter((p) => {
      if (!processFitsSiteType(p, site.type)) return false;
      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [document.processes, processQuery, site.type]);

  function processName(id: string) {
    return document.processes.find((p) => p.id === id)?.name ?? id;
  }

  function durationLabel(processId: string, durationOverride?: number) {
    try {
      const ticks = scheduledDuration(document, processId, {
        siteState: site.state,
        clock: scenario.clock,
        durationOverride,
      });
      return `${ticks}`;
    } catch {
      return "?";
    }
  }

  function closeQueue() {
    setQueueOpen(false);
    setProcessQuery("");
    setIdleTicks(1);
  }

  useEffect(() => {
    if (!queueOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeQueue();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [queueOpen]);

  return (
    <li className={`site-schedule-card ${selected ? "is-on" : ""}`}>
      <div className="site-schedule-row">
        <button
          type="button"
          className="site-schedule-select"
          onClick={onSelect}
        >
          <span className="site-schedule-title">
            <span className="font-medium">{site.name}</span>
            <span className="font-mono text-xs text-iron">{site.id}</span>
            {running.length > 0 && (
              <span className="text-xs text-kiln">busy</span>
            )}
            {looping && <span className="text-xs text-pond">loop</span>}
            {site.state.phase != null && (
              <span className="text-xs text-pond">
                {String(site.state.phase)}
              </span>
            )}
          </span>
          <span className="site-schedule-meta font-mono text-xs text-iron">
            {summarizeState(site)}
          </span>
        </button>

        <ol className="site-schedule-rail" aria-label="Process schedule">
          {scheduleEmpty && (
            <li className="site-schedule-chip is-idle">empty</li>
          )}
          {running.map((job) => (
            <li key={job.id} className="site-schedule-chip is-running">
              <span className="truncate">{processName(job.processId)}</span>
              <span
                className="font-mono text-[0.7rem] opacity-90"
                title="Ticks remaining"
              >
                {job.remaining}
                {job.durationOverride !== undefined
                  ? `/${job.durationOverride}`
                  : ""}
              </span>
            </li>
          ))}
          {queued.map((item, i) => (
            <li key={item.id} className="site-schedule-chip">
              <span className="site-schedule-ord">{running.length + i + 1}</span>
              <span className="truncate">{processName(item.processId)}</span>
              <span
                className="font-mono text-[0.7rem] text-iron"
                title="Scheduled duration (ticks)"
              >
                {durationLabel(item.processId, item.durationOverride)}
              </span>
              <button
                type="button"
                className="site-schedule-chip-x"
                aria-label={`Remove ${processName(item.processId)} from queue`}
                onClick={() => onCancelQueue(item.id)}
              >
                ×
              </button>
            </li>
          ))}
        </ol>

        <div className="site-schedule-actions">
          <button
            type="button"
            className={`site-schedule-action site-schedule-loop ${looping ? "is-on" : ""}`}
            aria-label={
              looping
                ? `Turn off loop for ${site.name}`
                : `Loop schedule for ${site.name}`
            }
            aria-pressed={looping}
            title={
              looping
                ? "Loop on — finished jobs rejoin the end of the queue"
                : "Loop off — enable to cycle the schedule forever"
            }
            onClick={() => onToggleLoop(!looping)}
          >
            <Repeat size={16} strokeWidth={1.75} />
            <span className="site-schedule-action-label">Loop</span>
          </button>
          <button
            type="button"
            className={`site-schedule-action site-schedule-queue ${queueOpen ? "is-on" : ""}`}
            aria-label={`Queue process on ${site.name}`}
            aria-haspopup="dialog"
            aria-expanded={queueOpen}
            title="Queue process"
            onClick={() => setQueueOpen(true)}
          >
            <ListPlus size={16} strokeWidth={1.75} />
            <span className="site-schedule-action-label">Queue</span>
          </button>
          <button
            type="button"
            className="site-schedule-action site-schedule-trash"
            aria-label={`Remove ${site.name}`}
            title="Remove from run"
            onClick={onRemove}
          >
            <Trash2 size={16} strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {queueOpen &&
        createPortal(
          <div className="queue-dialog-root" role="presentation">
            <button
              type="button"
              className="queue-dialog-backdrop"
              aria-label="Close queue dialog"
              onClick={closeQueue}
            />
            <div
              className="queue-dialog"
              role="dialog"
              aria-modal="true"
              aria-label={`Queue process on ${site.name}`}
            >
              <header className="queue-dialog-head">
                <div>
                  <p className="text-xs text-iron">Queue process</p>
                  <p className="font-medium leading-tight">{site.name}</p>
                </div>
                <Button type="button" onClick={closeQueue}>
                  Close
                </Button>
              </header>
              <input
                className="field"
                value={processQuery}
                onChange={(e) => setProcessQuery(e.target.value)}
                placeholder="Search processes"
                autoFocus
              />
              <ul className="queue-dialog-list">
                {recipes.length === 0 && (
                  <li className="px-2 py-2 text-sm text-iron">
                    No processes use site type {site.type}.
                  </li>
                )}
                {recipes.map((p) => {
                  const isIdle = p.tags.includes("idle");
                  let packTicks = "?";
                  try {
                    packTicks = String(
                      scheduledDuration(document, p.id, {
                        siteState: site.state,
                        clock: scenario.clock,
                      }),
                    );
                  } catch {
                    /* preview can fail if formula broken */
                  }
                  if (isIdle) {
                    return (
                      <li
                        key={p.id}
                        className="flex flex-wrap items-center gap-2 border-b border-[#3d342a]/40 px-2 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-medium leading-tight">{p.name}</p>
                          <p className="font-mono text-xs text-iron">
                            {p.id} · wait without work
                          </p>
                        </div>
                        <label className="flex items-center gap-1 text-xs text-iron">
                          Ticks
                          <input
                            className="field w-16 py-1 text-sm"
                            type="number"
                            min={1}
                            step={1}
                            value={idleTicks}
                            onChange={(e) =>
                              setIdleTicks(
                                Math.max(1, Math.floor(Number(e.target.value) || 1)),
                              )
                            }
                            aria-label="Idle ticks"
                          />
                        </label>
                        <Button
                          type="button"
                          tone="brass"
                          onClick={() => {
                            onEnqueue(p.id, idleTicks);
                            closeQueue();
                          }}
                        >
                          Queue {idleTicks}
                        </Button>
                      </li>
                    );
                  }
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        className="row-hit row-hit-compact"
                        onClick={() => {
                          onEnqueue(p.id);
                          closeQueue();
                        }}
                      >
                        <span className="font-medium">{p.name}</span>
                        <span className="ml-2 font-mono text-xs text-iron">
                          {packTicks}t
                          {p.tags.length ? ` · ${p.tags.join(", ")}` : ""}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>,
          globalThis.document.body,
        )}
    </li>
  );
}

function allowedStateKeys(
  document: {
    fieldDefs: { key: string; appliesTo: string }[];
    sites: { id: string; state: Record<string, Scalar> }[];
  },
  typeId?: string,
): string[] {
  const keys = new Set<string>();
  const type = typeId
    ? document.sites.find((s) => s.id === typeId)
    : undefined;
  if (type) {
    for (const key of Object.keys(type.state)) keys.add(key);
  }
  for (const def of document.fieldDefs) {
    if (def.appliesTo === "site") keys.add(def.key);
  }
  return [...keys].sort();
}

function InstanceStatePanel({
  instance,
  phases,
  allowedKeys,
  onSetState,
}: {
  instance: SiteInstance;
  phases: string[];
  allowedKeys: string[];
  onSetState: (id: string, key: string, value: Scalar) => void;
}) {
  const keys = useMemo(() => {
    const set = new Set([...allowedKeys, ...Object.keys(instance.state)]);
    return [...set].sort();
  }, [allowedKeys, instance.state]);

  return (
    <section className="inspector-tint-sites space-y-3 border border-[#3d342a] p-4">
      <div>
        <p className="text-sm text-iron">Instance state</p>
        <h2 className="font-display text-2xl leading-tight">{instance.name}</h2>
        <p className="font-mono text-xs text-iron">
          {instance.id} · type {instance.type}
        </p>
      </div>

      <p className="max-w-[48ch] text-sm text-iron">
        Live values for this scenario only. Processes write them when they
        finish. Board keeps the type defaults unchanged. Use the bin on the
        list to remove a site.
      </p>

      {phases.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm text-iron">Phase</p>
          <div className="flex flex-wrap gap-2">
            {phases.map((phase) => (
              <button
                key={phase}
                type="button"
                className={`chip chip-pond ${instance.state.phase === phase ? "is-on" : ""}`}
                onClick={() => onSetState(instance.id, "phase", phase)}
              >
                {phase}
              </button>
            ))}
          </div>
        </div>
      )}

      <dl className="space-y-2">
        {keys
          .filter((key) => key !== "phase" || phases.length === 0)
          .map((key) => {
            const value = instance.state[key];
            const display =
              value === undefined ? "" : value;
            return (
              <div key={key} className="flex items-center gap-2">
                <dt className="w-36 shrink-0 font-mono text-xs text-iron">
                  {key}
                </dt>
                <dd className="min-w-0 flex-1">
                  {typeof display === "boolean" ? (
                    <button
                      type="button"
                      className={`chip chip-pond ${display ? "is-on" : ""}`}
                      onClick={() => onSetState(instance.id, key, !display)}
                    >
                      {display ? "true" : "false"}
                    </button>
                  ) : typeof display === "number" || display === "" ? (
                    <input
                      className="field font-mono"
                      type="number"
                      value={typeof display === "number" ? display : 0}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        if (!Number.isFinite(next)) return;
                        onSetState(instance.id, key, next);
                      }}
                    />
                  ) : (
                    <input
                      className="field"
                      value={String(display)}
                      onChange={(e) =>
                        onSetState(instance.id, key, e.target.value)
                      }
                    />
                  )}
                </dd>
              </div>
            );
          })}
      </dl>
    </section>
  );
}

function summarizeState(site: SiteInstance): string {
  const parts = Object.entries(site.state)
    .filter(([key]) => key !== "phase")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${String(value)}`);
  return parts.length > 0 ? parts.join(" · ") : "no extra state";
}

function formatNum(n: number): string {
  const r = roundPile(n);
  if (Number.isInteger(r)) return String(r);
  return String(r);
}
