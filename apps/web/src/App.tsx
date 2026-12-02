import { useEffect, useId, useRef, useState } from "react";
import {
  BarChart3,
  Cloud,
  FolderOpen,
  Layers,
  Play,
  Share2,
} from "lucide-react";
import { BoardPanel } from "./components/BoardPanel";
import { DashPanel } from "./components/DashPanel";
import { GraphPanel } from "./components/GraphPanel";
import { IoPanel } from "./components/IoPanel";
import { PackPanel } from "./components/PackPanel";
import { RunPanel } from "./components/RunPanel";
import { Button } from "./components/ui/Button";
import { usePackStore } from "./usePackStore";
import type { Tab } from "./packStore";

const TOOLS: { id: Tab; label: string; icon: typeof Share2 }[] = [
  { id: "graph", label: "Chain", icon: Share2 },
  { id: "board", label: "Board", icon: Layers },
  { id: "run", label: "Run", icon: Play },
  { id: "dash", label: "Compare", icon: BarChart3 },
  { id: "io", label: "Files", icon: FolderOpen },
  { id: "pack", label: "Host", icon: Cloud },
];

export default function App() {
  const ready = usePackStore((s) => s.ready);
  const document = usePackStore((s) => s.document);
  const mode = usePackStore((s) => s.mode);
  const hosted = usePackStore((s) => s.hosted);
  const tab = usePackStore((s) => s.tab);
  const setTab = usePackStore((s) => s.setTab);
  const error = usePackStore((s) => s.error);
  const notice = usePackStore((s) => s.notice);
  const clearMessages = usePackStore((s) => s.clearMessages);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerId = useId();
  const drawerRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!drawerOpen) return;
    const node = drawerRef.current;
    if (!node) return;
    const focusables = node.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    focusables[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerOpen(false);
        handleRef.current?.focus();
        return;
      }
      if (e.key !== "Tab" || focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      if (e.shiftKey && globalThis.document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && globalThis.document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <p className="font-display text-2xl text-iron">Opening the pack…</p>
      </div>
    );
  }

  const chain = tab === "graph";

  function pickTool(id: Tab) {
    setTab(id);
    setDrawerOpen(false);
  }

  const toolButtons = (variant: "rail" | "drawer") =>
    TOOLS.map(({ id, label, icon: Icon }) => (
      <button
        key={id}
        type="button"
        onClick={() => pickTool(id)}
        className={`${variant === "rail" ? "rail-tool" : "drawer-tool"} ${
          tab === id ? "is-on" : ""
        }`}
        aria-current={tab === id ? "page" : undefined}
      >
        <Icon size={variant === "rail" ? 18 : 16} aria-hidden />
        <span>{label}</span>
      </button>
    ));

  return (
    <div className="flex min-h-dvh">
      <nav
        className="rail hidden md:flex"
        aria-label="Tools"
      >
        {toolButtons("rail")}
      </nav>

      <div
        className={`flex min-w-0 flex-1 flex-col ${
          chain ? "" : "mx-auto w-full max-w-5xl"
        }`}
      >
        <header className="flex flex-col gap-1 border-b border-[#3d342a] px-4 py-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <h1 className="font-display truncate text-[1.65rem] leading-none">
              {document.name}
            </h1>
            <p className="mt-1 text-sm text-iron">{document.gameId}</p>
          </div>
          <p
            className={`text-sm ${mode === "hosted" ? "text-brass" : "text-iron"}`}
          >
            {mode === "hosted"
              ? hosted?.workspaceName ?? "Shared pack"
              : "This device only"}
          </p>
        </header>

        {error && (
          <div
            className="banner border-l-4 border-ember bg-ember/15"
            role="alert"
          >
            <p>{error}</p>
            <Button onClick={clearMessages}>Dismiss</Button>
          </div>
        )}
        {notice && !error && (
          <div
            className="banner border-l-4 border-moss bg-moss/15"
            role="status"
          >
            <p>{notice}</p>
            <Button onClick={clearMessages}>Dismiss</Button>
          </div>
        )}

        <main
          className={
            chain
              ? "flex-1 overflow-hidden"
              : "flex-1 overflow-y-auto px-4 py-4"
          }
        >
          {tab === "graph" && <GraphPanel />}
          {tab === "board" && <BoardPanel />}
          {tab === "run" && <RunPanel />}
          {tab === "dash" && <DashPanel />}
          {tab === "io" && <IoPanel />}
          {tab === "pack" && <PackPanel />}
        </main>
      </div>

      <button
        ref={handleRef}
        type="button"
        className="drawer-handle md:hidden"
        aria-expanded={drawerOpen}
        aria-controls={drawerId}
        onClick={() => setDrawerOpen((open) => !open)}
      >
        <span className="sr-only">{drawerOpen ? "Close tools" : "Open tools"}</span>
        <span aria-hidden className="drawer-handle-bar" />
      </button>

      {drawerOpen && (
        <button
          type="button"
          className="drawer-backdrop md:hidden"
          aria-label="Close tools"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <div
        id={drawerId}
        ref={drawerRef}
        className={`drawer md:hidden ${drawerOpen ? "is-open" : ""}`}
        role="dialog"
        aria-modal={drawerOpen}
        aria-label="Tools"
        hidden={!drawerOpen}
      >
        <p className="px-4 pb-2 pt-4 text-sm text-iron">Tools</p>
        <nav className="flex flex-col gap-1 px-2 pb-4">{toolButtons("drawer")}</nav>
      </div>
    </div>
  );
}
