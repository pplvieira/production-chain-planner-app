import { useEffect, useState } from "react";
import type { Process, Scalar, Site, Stock } from "@pcp/schema";
import { AddReveal } from "../AddReveal";
import { FormulaField } from "../FormulaField";
import { Button } from "../ui/Button";
import { usePackStore } from "../../usePackStore";
import { KindTags } from "./KindTags";

function parseExpr(raw: string): number | string {
  const trimmed = raw.trim();
  if (trimmed !== "" && Number.isFinite(Number(trimmed))) return Number(trimmed);
  return trimmed;
}

export function EntityInspector({ onClose }: { onClose?: () => void }) {
  const document = usePackStore((s) => s.document);
  const selectedProcessId = usePackStore((s) => s.selectedProcessId);
  const selectedStockId = usePackStore((s) => s.selectedStockId);
  const selectedSiteId = usePackStore((s) => s.selectedSiteId);
  const stock = document.stocks.find((s) => s.id === selectedStockId);
  const site = document.sites.find((s) => s.id === selectedSiteId);
  const process = document.processes.find((p) => p.id === selectedProcessId);

  if (stock) return <StockInspector stock={stock} onClose={onClose} />;
  if (selectedStockId)
    return <MissingStock id={selectedStockId} onClose={onClose} />;
  if (site) return <SiteInspector site={site} onClose={onClose} />;
  if (process) return <ProcessInspector process={process} onClose={onClose} />;

  return (
    <div className="space-y-2 p-4">
      <h2 className="font-display text-xl">Nothing selected</h2>
      <p className="max-w-[40ch] text-sm text-iron">
        Click a stock, site, or process on the chain — or pick one from the
        board list — to edit it here.
      </p>
    </div>
  );
}

function InspectorHead({
  kind,
  title,
  id,
  onClose,
}: {
  kind: string;
  title: string;
  id: string;
  onClose?: () => void;
}) {
  return (
    <header className="flex items-start justify-between gap-3">
      <div>
        <p className="text-sm text-iron">{kind}</p>
        <h2 className="font-display text-2xl leading-tight">{title}</h2>
        <p className="font-mono text-xs text-iron">{id}</p>
      </div>
      {onClose && (
        <Button onClick={onClose} aria-label="Close editor">
          Close
        </Button>
      )}
    </header>
  );
}

function MissingStock({ id, onClose }: { id: string; onClose?: () => void }) {
  const dispatch = usePackStore((s) => s.dispatch);
  const selectStock = usePackStore((s) => s.selectStock);

  return (
    <div className="space-y-4 p-4">
      <InspectorHead kind="External stock" title={id} id={id} onClose={onClose} />
      <p className="max-w-[40ch] text-sm text-iron">
        Used by a process, but it is not in this pack yet. Add it to edit name
        and ticker.
      </p>
      <Button
        tone="moss"
        className="w-full"
        onClick={() => {
          const result = dispatch({
            op: "stock.upsert",
            stock: { id, name: id },
          });
          if (result.ok) selectStock(id);
        }}
      >
        Add to pack
      </Button>
    </div>
  );
}

function StockInspector({
  stock,
  onClose,
}: {
  stock: Stock;
  onClose?: () => void;
}) {
  const dispatch = usePackStore((s) => s.dispatch);
  const [name, setName] = useState(stock.name);
  const [ticker, setTicker] = useState(stock.ticker ?? "");

  useEffect(() => {
    setName(stock.name);
    setTicker(stock.ticker ?? "");
  }, [stock.id, stock.name, stock.ticker]);

  function save(next: { name?: string; ticker?: string }) {
    const nextName = (next.name ?? name).trim();
    const nextTicker = (next.ticker ?? ticker).trim();
    if (!nextName) return;
    dispatch({
      op: "stock.upsert",
      stock: {
        ...stock,
        name: nextName,
        ticker: nextTicker || undefined,
      },
    });
  }

  return (
    <div className="space-y-4 p-4">
      <InspectorHead kind="Stock" title={stock.name} id={stock.id} onClose={onClose} />
      <label className="block space-y-1">
        <span className="text-sm text-iron">Name</span>
        <input
          className="field"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            if (name.trim() && name.trim() !== stock.name) save({ name });
          }}
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm text-iron">Ticker</span>
        <input
          className="field font-mono"
          value={ticker}
          maxLength={8}
          placeholder="optional"
          onChange={(e) => setTicker(e.target.value)}
          onBlur={() => {
            const next = ticker.trim();
            if ((stock.ticker ?? "") !== next) save({ ticker });
          }}
        />
      </label>
      <KindTags
        kind="stock"
        entityTags={stock.tags}
        onChange={(tags) =>
          dispatch({ op: "stock.upsert", stock: { ...stock, tags } })
        }
      />
    </div>
  );
}

function SiteInspector({
  site,
  onClose,
}: {
  site: Site;
  onClose?: () => void;
}) {
  const dispatch = usePackStore((s) => s.dispatch);
  const [name, setName] = useState(site.name);
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newPhase, setNewPhase] = useState("");

  useEffect(() => {
    setName(site.name);
  }, [site.id, site.name]);

  function write(next: Site) {
    dispatch({ op: "site.upsert", site: next });
  }

  function setState(key: string, value: Scalar) {
    write({ ...site, state: { ...site.state, [key]: value } });
  }

  function addPhase(raw: string) {
    const phase = raw.trim();
    if (!phase || site.phases.includes(phase)) return false;
    const phases = [...site.phases, phase];
    const state =
      site.state.phase === undefined && phases.length === 1
        ? { ...site.state, phase }
        : site.state;
    write({ ...site, phases, state });
    setNewPhase("");
    return true;
  }

  function removePhase(phase: string) {
    const phases = site.phases.filter((p) => p !== phase);
    const state = { ...site.state };
    if (state.phase === phase) {
      if (phases[0]) state.phase = phases[0];
      else delete state.phase;
    }
    write({ ...site, phases, state });
  }

  return (
    <div className="space-y-4 p-4">
      <InspectorHead kind="Site type" title={site.name} id={site.id} onClose={onClose} />
      <p className="max-w-[40ch] text-sm text-iron">
        Default state for new instances spawned in Run. Editing here does not
        change a live field.
      </p>
      <label className="block space-y-1">
        <span className="text-sm text-iron">Name</span>
        <input
          className="field"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            const next = name.trim();
            if (next && next !== site.name) write({ ...site, name: next });
          }}
        />
      </label>

      <div className="space-y-2">
        <p className="text-sm text-iron">Phases</p>
        <p className="text-xs text-iron">
          Allowed phase names for this site type. Click one to set the default.
        </p>
        <div className="flex flex-wrap gap-2">
          {site.phases.map((phase) => (
            <div key={phase} className="flex items-center gap-1">
              <button
                type="button"
                className={`chip chip-pond ${site.state.phase === phase ? "is-on" : ""}`}
                onClick={() => setState("phase", phase)}
              >
                {phase}
              </button>
              <button
                type="button"
                className="text-xs text-ember"
                aria-label={`Remove phase ${phase}`}
                onClick={() => removePhase(phase)}
              >
                ×
              </button>
            </div>
          ))}
          {site.phases.length === 0 && (
            <span className="text-sm text-iron">No phases yet</span>
          )}
        </div>
        <AddReveal
          label="+ Add phase"
          tone="pond"
          onCancel={() => setNewPhase("")}
        >
          {(close) => (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (addPhase(newPhase)) close();
              }}
            >
              <input
                className="field font-mono"
                placeholder="e.g. fallow"
                value={newPhase}
                onChange={(e) => setNewPhase(e.target.value)}
                autoFocus
                required
              />
              <Button type="submit" tone="pond" className="w-full">
                Add phase
              </Button>
            </form>
          )}
        </AddReveal>
      </div>

      <KindTags
        kind="site"
        entityTags={site.tags}
        onChange={(tags) => write({ ...site, tags })}
      />

      <div className="space-y-2">
        <p className="text-sm text-iron">Default state</p>
        <dl className="space-y-2">
          {Object.entries(site.state)
            .filter(([key]) => key !== "phase" || site.phases.length === 0)
            .map(([key, value]) => (
              <div key={key} className="flex items-center gap-2">
                <dt className="w-32 shrink-0 font-mono text-xs text-iron">{key}</dt>
                <dd className="min-w-0 flex-1">
                  {typeof value === "boolean" ? (
                    <button
                      type="button"
                      className={`chip chip-pond ${value ? "is-on" : ""}`}
                      onClick={() => setState(key, !value)}
                    >
                      {value ? "true" : "false"}
                    </button>
                  ) : typeof value === "number" ? (
                    <input
                      className="field font-mono"
                      type="number"
                      defaultValue={value}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        if (Number.isFinite(next) && next !== value) {
                          setState(key, next);
                        }
                      }}
                    />
                  ) : (
                    <input
                      className="field"
                      defaultValue={value}
                      key={`${site.id}-${key}-${value}`}
                      onBlur={(e) => {
                        if (e.target.value !== value) setState(key, e.target.value);
                      }}
                    />
                  )}
                </dd>
                <Button
                  aria-label={`Remove ${key}`}
                  onClick={() => {
                    const state = { ...site.state };
                    delete state[key];
                    write({ ...site, state });
                  }}
                >
                  ×
                </Button>
              </div>
            ))}
        </dl>
        <AddReveal
          label="+ Add state key"
          tone="pond"
          onCancel={() => {
            setNewKey("");
            setNewValue("");
          }}
        >
          {(close) => (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                const key = newKey.trim();
                if (!key) return;
                const raw = newValue.trim();
                const value: Scalar =
                  raw === "true"
                    ? true
                    : raw === "false"
                      ? false
                      : Number.isFinite(Number(raw)) && raw !== ""
                        ? Number(raw)
                        : raw;
                setState(key, value);
                setNewKey("");
                setNewValue("");
                close();
              }}
            >
              <input
                className="field font-mono"
                placeholder="key"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                autoFocus
                required
              />
              <input
                className="field"
                placeholder="value"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
              />
              <Button type="submit" tone="pond" className="w-full">
                Add key
              </Button>
            </form>
          )}
        </AddReveal>
      </div>
    </div>
  );
}

function ProcessInspector({
  process,
  onClose,
}: {
  process: Process;
  onClose?: () => void;
}) {
  const document = usePackStore((s) => s.document);
  const preview = usePackStore((s) => s.preview);
  const dispatch = usePackStore((s) => s.dispatch);
  const dispatchScenario = usePackStore((s) => s.dispatchScenario);
  const selectSite = usePackStore((s) => s.selectSite);
  const setTab = usePackStore((s) => s.setTab);
  const selectSiteInstance = usePackStore((s) => s.selectSiteInstance);
  const [name, setName] = useState(process.name);
  const [duration, setDuration] = useState(
    process.duration === undefined ? "" : String(process.duration),
  );

  useEffect(() => {
    setName(process.name);
    setDuration(process.duration === undefined ? "" : String(process.duration));
  }, [process.id, process.name, process.duration]);

  const primarySiteId = process.sites[0];
  const site = primarySiteId
    ? document.sites.find((s) => s.id === primarySiteId)
    : undefined;

  function write(next: Process) {
    dispatch({ op: "process.upsert", process: next });
    dispatch({
      op: "process.preview",
      preview: { processId: next.id },
    });
  }

  function openInRun() {
    const type = process.anySite
      ? document.sites[0]?.id
      : process.sites[0];
    if (type) {
      const spawned = dispatchScenario({
        op: "scenario.spawnSite",
        type,
      });
      if (spawned.ok) {
        const last = spawned.scenario.sites.at(-1);
        if (last) selectSiteInstance(last.id);
      }
    }
    setTab("run");
  }

  function toggleSiteType(siteId: string) {
    const has = process.sites.includes(siteId);
    const sites = has
      ? process.sites.filter((id) => id !== siteId)
      : [...process.sites, siteId];
    write({ ...process, sites, anySite: false });
  }

  return (
    <div className="space-y-4 p-4">
      <InspectorHead
        kind="Process"
        title={process.name}
        id={process.id}
        onClose={onClose}
      />

      {preview && preview.outputs.length > 0 && (
        <div>
          <p className="text-sm text-iron">Yield against default state</p>
          <ul className="mt-1 space-y-1">
            {preview.outputs.map((o) => (
              <li key={o.stock}>
                <p className="font-display text-4xl leading-none text-kiln tabular-nums">
                  {typeof o.amount === "number"
                    ? Number.isInteger(o.amount)
                      ? o.amount
                      : o.amount.toFixed(2)
                    : o.amount}
                </p>
                <p className="mt-1 text-sm text-moss">{o.stock}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {preview && (
        <p className={preview.canRun ? "text-sm text-moss" : "text-sm text-ember"}>
          {preview.canRun
            ? "Would run against defaults"
            : "Blocked until default conditions pass"}
        </p>
      )}

      <label className="block space-y-1">
        <span className="text-sm text-iron">Name</span>
        <input
          className="field"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            const next = name.trim();
            if (next && next !== process.name) write({ ...process, name: next });
          }}
        />
      </label>

      <div className="space-y-2">
        <p className="text-sm text-iron">Sites (where this can run)</p>
        <p className="text-xs text-iron">
          Pick one or many types. Yields already use{" "}
          <span className="font-mono">site.*</span> of the instance at run time.
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={process.anySite}
            onChange={(e) =>
              write({
                ...process,
                anySite: e.target.checked,
                sites: e.target.checked ? [] : process.sites,
              })
            }
          />
          Any site (e.g. Idle)
        </label>
        {!process.anySite && (
          <ul className="space-y-1">
            {document.sites.map((s) => (
              <li key={s.id}>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={process.sites.includes(s.id)}
                    onChange={() => toggleSiteType(s.id)}
                  />
                  <span>{s.name}</span>
                  <span className="font-mono text-xs text-iron">{s.id}</span>
                </label>
              </li>
            ))}
            {document.sites.length === 0 && (
              <li className="text-sm text-iron">No site types in the pack yet.</li>
            )}
          </ul>
        )}
        {!process.anySite && process.sites.length === 0 && (
          <p className="text-xs text-iron">
            No sites selected → site-less process (no instance).
          </p>
        )}
      </div>

      {site && (
        <div className="space-y-2">
          <p className="text-sm text-iron">{site.name}</p>
          {site.phases.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {site.phases.map((phase) => (
                <button
                  key={phase}
                  type="button"
                  className={`chip chip-pond ${site.state.phase === phase ? "is-on" : ""}`}
                  onClick={() => {
                    dispatch({
                      op: "site.upsert",
                      site: {
                        ...site,
                        state: { ...site.state, phase },
                      },
                    });
                    dispatch({
                      op: "process.preview",
                      preview: { processId: process.id },
                    });
                  }}
                >
                  {phase}
                </button>
              ))}
            </div>
          )}
          {Object.entries(site.state)
            .filter(([key]) => key !== "phase")
            .map(([key, value]) =>
              typeof value === "number" ? (
                <label key={key} className="flex items-center gap-2">
                  <span className="w-32 shrink-0 font-mono text-xs text-iron">
                    {key}
                  </span>
                  <input
                    className="field font-mono"
                    type="number"
                    defaultValue={value}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      if (!Number.isFinite(next) || next === value) return;
                      dispatch({
                        op: "site.upsert",
                        site: {
                          ...site,
                          state: { ...site.state, [key]: next },
                        },
                      });
                      dispatch({
                        op: "process.preview",
                        preview: { processId: process.id },
                      });
                    }}
                  />
                </label>
              ) : null,
            )}
          <Button className="w-full" onClick={() => selectSite(site.id)}>
            Edit {site.name}
          </Button>
        </div>
      )}

      {preview && Object.keys(preview.nextState).length > 0 && (
        <div>
          <p className="text-sm text-iron">Instance state after start</p>
          <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
            {Object.entries(preview.nextState).map(([key, value]) => (
              <div key={key} className="flex justify-between gap-2">
                <dt className="text-iron">{key}</dt>
                <dd className="font-mono">{String(value)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <Button tone="brass" className="w-full" onClick={openInRun}>
        Open in Run
      </Button>

      <KindTags
        kind="process"
        entityTags={process.tags}
        onChange={(tags) => write({ ...process, tags })}
      />

      <ProcessIoEditor
        process={process}
        write={write}
        duration={duration}
        setDuration={setDuration}
      />

      <p className="max-w-[48ch] text-xs text-iron">
        Formulas may use <span className="font-mono">site.*</span>,{" "}
        <span className="font-mono">env.*</span>,{" "}
        <span className="font-mono">clock</span>,{" "}
        <span className="font-mono">min/max/clamp</span>,{" "}
        <span className="font-mono">random.random()</span>,{" "}
        <span className="font-mono">random.randint(a, b)</span>. Focus a field
        for suggestions.
      </p>
    </div>
  );
}

function ProcessIoEditor({
  process,
  write,
  duration,
  setDuration,
}: {
  process: Process;
  write: (next: Process) => void;
  duration: string;
  setDuration: (v: string) => void;
}) {
  const document = usePackStore((s) => s.document);
  const [outStock, setOutStock] = useState(document.stocks[0]?.id ?? "");
  const [outAmount, setOutAmount] = useState("1");
  const [inStock, setInStock] = useState(document.stocks[0]?.id ?? "");
  const [inAmount, setInAmount] = useState("1");
  const [condExpr, setCondExpr] = useState('site.phase == "ripe"');
  const [condMode, setCondMode] = useState<"required" | "modifier">("required");

  useEffect(() => {
    if (!outStock && document.stocks[0]) setOutStock(document.stocks[0].id);
    if (!inStock && document.stocks[0]) setInStock(document.stocks[0].id);
  }, [document.stocks, outStock, inStock]);

  return (
    <div className="recipe-block space-y-3">
      <p className="text-sm font-medium text-kiln">Recipe</p>

      <section className="io-section space-y-2">
        <p className="text-sm text-iron">Inputs</p>
        {process.requiredIn.length === 0 && (
          <p className="text-sm text-iron">No required inputs.</p>
        )}
        {process.requiredIn.map((io, index) => (
          <div
            key={`${process.id}-in-${index}-${io.stock}`}
            className="io-row"
          >
            <select
              className="field io-stock"
              value={io.stock}
              onChange={(e) => {
                const stock = e.target.value;
                const requiredIn = process.requiredIn.map((row, i) =>
                  i === index ? { ...row, stock } : row,
                );
                write({ ...process, requiredIn });
              }}
            >
              {document.stocks.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
              {!document.stocks.some((s) => s.id === io.stock) && (
                <option value={io.stock}>{io.stock} (missing)</option>
              )}
            </select>
            <input
              className="field io-amount font-mono"
              defaultValue={String(io.amount)}
              key={`${io.stock}-${String(io.amount)}`}
              onBlur={(e) => {
                const amount = parseExpr(e.target.value);
                if (String(amount) === String(io.amount)) return;
                const requiredIn = process.requiredIn.map((row, i) =>
                  i === index ? { ...row, amount } : row,
                );
                write({ ...process, requiredIn });
              }}
            />
            <Button
              aria-label="Remove input"
              onClick={() =>
                write({
                  ...process,
                  requiredIn: process.requiredIn.filter((_, i) => i !== index),
                })
              }
            >
              ×
            </Button>
          </div>
        ))}
        <AddReveal
          label="+ Add input"
          tone="kiln"
          onCancel={() => setInAmount("1")}
        >
          {(close) => (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!inStock) return;
                write({
                  ...process,
                  requiredIn: [
                    ...process.requiredIn,
                    { stock: inStock, amount: parseExpr(inAmount) },
                  ],
                });
                setInAmount("1");
                close();
              }}
            >
              <select
                className="field"
                value={inStock}
                onChange={(e) => setInStock(e.target.value)}
              >
                {document.stocks.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                className="field font-mono"
                value={inAmount}
                onChange={(e) => setInAmount(e.target.value)}
                placeholder="amount"
              />
              <Button
                type="submit"
                tone="kiln"
                className="w-full"
                disabled={document.stocks.length === 0}
              >
                Add input
              </Button>
            </form>
          )}
        </AddReveal>
      </section>

      <section className="io-section space-y-2">
        <p className="text-sm text-iron">Outputs</p>
        {process.outputs.length === 0 && (
          <p className="text-sm text-iron">
            No products yet. Add a stock this recipe produces.
          </p>
        )}
        {process.outputs.map((output, index) => (
          <div
            key={`${process.id}-out-${index}-${output.stock}`}
            className="io-row io-row-stack"
          >
            <div className="io-row">
              <select
                className="field io-stock"
                value={output.stock}
                onChange={(e) => {
                  const stock = e.target.value;
                  const outputs = process.outputs.map((o, i) =>
                    i === index ? { ...o, stock } : o,
                  );
                  write({ ...process, outputs });
                }}
              >
                {document.stocks.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
                {!document.stocks.some((s) => s.id === output.stock) && (
                  <option value={output.stock}>{output.stock} (missing)</option>
                )}
              </select>
              <Button
                aria-label="Remove output"
                onClick={() =>
                  write({
                    ...process,
                    outputs: process.outputs.filter((_, i) => i !== index),
                  })
                }
              >
                ×
              </Button>
            </div>
            <OutputFormula
              document={document}
              process={process}
              stock={output.stock}
              amount={output.amount}
              index={index}
              write={write}
            />
          </div>
        ))}
        <AddReveal
          label="+ Add output"
          tone="kiln"
          onCancel={() => setOutAmount("1")}
        >
          {(close) => (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!outStock) return;
                write({
                  ...process,
                  outputs: [
                    ...process.outputs,
                    { stock: outStock, amount: parseExpr(outAmount) },
                  ],
                });
                setOutAmount("1");
                close();
              }}
            >
              <select
                className="field"
                value={outStock}
                onChange={(e) => setOutStock(e.target.value)}
                required
              >
                {document.stocks.length === 0 && (
                  <option value="">Add a stock first</option>
                )}
                {document.stocks.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                className="field font-mono"
                value={outAmount}
                onChange={(e) => setOutAmount(e.target.value)}
                placeholder="amount"
              />
              <Button
                type="submit"
                tone="kiln"
                className="w-full"
                disabled={document.stocks.length === 0}
              >
                Add output
              </Button>
            </form>
          )}
        </AddReveal>
      </section>

      <section className="io-section space-y-2">
        <label className="block space-y-1">
          <span className="text-sm text-iron">Duration</span>
          <FormulaField
            document={document}
            siteTypeId={process.sites[0]}
            value={duration}
            placeholder="hours or formula — try random.randint(40, 56)"
            onChange={setDuration}
            onCommit={(raw) => {
              const next = raw.trim() === "" ? undefined : parseExpr(raw);
              if (String(next ?? "") !== String(process.duration ?? "")) {
                write({ ...process, duration: next });
              }
            }}
          />
        </label>
      </section>

      <section className="io-section space-y-2">
        <p className="text-sm text-iron">Conditions</p>
        {process.conditions.map((c, index) => (
          <ConditionRow
            key={`${process.id}-cond-${index}`}
            document={document}
            process={process}
            index={index}
            expr={c.expr}
            mode={c.mode}
            write={write}
          />
        ))}
        <AddReveal
          label="+ Add condition"
          tone="kiln"
          onCancel={() => {
            setCondExpr('site.phase == "ripe"');
            setCondMode("required");
          }}
        >
          {(close) => (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                const expr = condExpr.trim();
                if (!expr) return;
                write({
                  ...process,
                  conditions: [...process.conditions, { expr, mode: condMode }],
                });
                close();
              }}
            >
              <select
                className="field"
                value={condMode}
                onChange={(e) =>
                  setCondMode(e.target.value as "required" | "modifier")
                }
              >
                <option value="required">required</option>
                <option value="modifier">modifier</option>
              </select>
              <FormulaField
                document={document}
                siteTypeId={process.sites[0]}
                value={condExpr}
                onChange={setCondExpr}
                placeholder='e.g. site.phase == "ripe"'
              />
              <Button type="submit" tone="kiln" className="w-full">
                Add condition
              </Button>
            </form>
          )}
        </AddReveal>
      </section>
    </div>
  );
}

function ConditionRow({
  document,
  process,
  index,
  expr,
  mode,
  write,
}: {
  document: import("@pcp/schema").GameDocument;
  process: Process;
  index: number;
  expr: string;
  mode: "required" | "modifier";
  write: (next: Process) => void;
}) {
  const [raw, setRaw] = useState(expr);
  useEffect(() => {
    setRaw(expr);
  }, [expr, process.id]);

  return (
    <div className="space-y-1 border border-[#3d342a] p-2">
      <div className="flex gap-2">
        <select
          className="field w-32"
          value={mode}
          onChange={(e) => {
            const nextMode = e.target.value as "required" | "modifier";
            const conditions = process.conditions.map((row, i) =>
              i === index ? { ...row, mode: nextMode } : row,
            );
            write({ ...process, conditions });
          }}
        >
          <option value="required">required</option>
          <option value="modifier">modifier</option>
        </select>
        <Button
          aria-label="Remove condition"
          onClick={() =>
            write({
              ...process,
              conditions: process.conditions.filter((_, i) => i !== index),
            })
          }
        >
          ×
        </Button>
      </div>
      <FormulaField
        document={document}
        siteTypeId={process.sites[0]}
        value={raw}
        onChange={setRaw}
        onCommit={(nextExpr) => {
          const next = nextExpr.trim();
          if (!next || next === expr) return;
          const conditions = process.conditions.map((row, i) =>
            i === index ? { ...row, expr: next } : row,
          );
          write({ ...process, conditions });
        }}
      />
    </div>
  );
}

function OutputFormula({
  document,
  process,
  stock,
  amount,
  index,
  write,
}: {
  document: import("@pcp/schema").GameDocument;
  process: Process;
  stock: string;
  amount: number | string;
  index: number;
  write: (next: Process) => void;
}) {
  const [raw, setRaw] = useState(String(amount));
  useEffect(() => {
    setRaw(String(amount));
  }, [amount, process.id, stock]);

  return (
    <label className="block min-w-0 space-y-1">
      <span className="text-xs text-iron">Amount / formula</span>
      <FormulaField
        document={document}
        siteTypeId={process.sites[0]}
        value={raw}
        onChange={setRaw}
        onCommit={(value) => {
          const nextAmount = parseExpr(value);
          if (String(nextAmount) === String(amount)) return;
          const outputs = process.outputs.map((o, i) =>
            i === index ? { ...o, amount: nextAmount } : o,
          );
          write({ ...process, outputs });
        }}
      />
    </label>
  );
}
