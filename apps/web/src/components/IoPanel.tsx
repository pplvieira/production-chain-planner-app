import { useRef, useState } from "react";
import { dumpMarkdown } from "@pcp/engine";
import {
  downloadDocument,
  downloadJava,
  downloadPcc,
  isBlankPack,
  readPackFile,
} from "../io";
import { usePackStore } from "../usePackStore";
import { Button } from "./ui/Button";

type Pending = { data: unknown; source: string };

export function IoPanel() {
  const document = usePackStore((s) => s.document);
  const dispatch = usePackStore((s) => s.dispatch);
  const reportError = usePackStore((s) => s.reportError);
  const loadSampleWorkspace = usePackStore((s) => s.loadSampleWorkspace);
  const [pending, setPending] = useState<Pending | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dump = dumpMarkdown(document);

  function importData(data: unknown, source: string) {
    if (isBlankPack(document)) {
      dispatch({ op: "document.replace", document: data });
      return;
    }
    setPending({ data, source });
  }

  function confirm(mode: "merge" | "replace") {
    if (!pending) return;
    dispatch(
      mode === "merge"
        ? { op: "document.merge", document: pending.data }
        : { op: "document.replace", document: pending.data },
    );
    setPending(null);
  }

  return (
    <div className="space-y-4">
      <p className="max-w-[52ch] text-sm text-iron">
        This pack is the type catalog (stocks, sites, processes). Import v3,
        planner v1 JSON, Java item/recipe/building types, or a PCC recipe list.
        Exports never include running instances.
      </p>

      <div className="grid grid-cols-2 gap-2">
        <Button tone="brass" onClick={() => loadSampleWorkspace()}>
          Load wood/grain demo
        </Button>
        <Button onClick={() => downloadDocument(document)}>Download v3 JSON</Button>
        <Button onClick={() => fileRef.current?.click()}>Upload pack</Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json,.txt,.pcc"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            void readPackFile(file)
              .then((ingested) =>
                importData(ingested.document, `${file.name} (${ingested.kind})`),
              )
              .catch((err: unknown) => {
                reportError(
                  err instanceof Error ? err.message : "Could not read that file",
                );
              });
          }}
        />
        <Button onClick={() => downloadJava(document)}>Download Java types</Button>
        <Button onClick={() => downloadPcc(document)}>Download PCC txt</Button>
        <Button
          tone="ember"
          onClick={() => dispatch({ op: "document.reset" })}
        >
          Reset pack
        </Button>
      </div>

      {pending && (
        <div className="space-y-3 border border-kiln bg-board p-4">
          <p>
            Import <span className="font-mono">{pending.source}</span> into{" "}
            {document.name}?
          </p>
          <div className="flex flex-wrap gap-2">
            <Button tone="brass" onClick={() => confirm("merge")}>
              Merge
            </Button>
            <Button tone="ember" onClick={() => confirm("replace")}>
              Replace
            </Button>
            <Button onClick={() => setPending(null)}>Cancel</Button>
          </div>
        </div>
      )}

      <section>
        <p className="mb-2 text-sm text-iron">What the CLI would print</p>
        <pre className="max-h-80 overflow-auto border border-[#3d342a] bg-board p-3 font-mono text-[11px] leading-5 whitespace-pre-wrap">
          {dump}
        </pre>
      </section>
    </div>
  );
}
