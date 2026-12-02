import { useState } from "react";
import {
  createWorkspace,
  currentUser,
  joinWorkspace,
  listWorkspaces,
  loadWorkspaceDocument,
  saveWorkspaceDocument,
  signInAnonymously,
  signInWithEmail,
  signOutHosted,
  type HostedWorkspace,
} from "../hosted/api";
import { hostedConfigured } from "../hosted/client";
import { usePackStore } from "../usePackStore";
import { Button } from "./ui/Button";

export function PackPanel() {
  const document = usePackStore((s) => s.document);
  const currentBlob = usePackStore((s) => s.currentBlob);
  const mode = usePackStore((s) => s.mode);
  const user = usePackStore((s) => s.user);
  const hosted = usePackStore((s) => s.hosted);
  const setUser = usePackStore((s) => s.setUser);
  const connectHosted = usePackStore((s) => s.connectHosted);
  const disconnectHosted = usePackStore((s) => s.disconnectHosted);
  const setCloudSave = usePackStore((s) => s.setCloudSave);
  const reportError = usePackStore((s) => s.reportError);
  const [email, setEmail] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [workspaces, setWorkspaces] = useState<HostedWorkspace[]>([]);
  const [busy, setBusy] = useState(false);
  const configured = hostedConfigured();

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      reportError(err instanceof Error ? `${label}: ${err.message}` : String(err));
    } finally {
      setBusy(false);
    }
  }

  function attachCloud(workspaceId: string) {
    setCloudSave((blob) => saveWorkspaceDocument(workspaceId, blob));
  }

  async function refreshUserAndList() {
    const next = await currentUser();
    setUser(next);
    if (next) setWorkspaces(await listWorkspaces());
    else setWorkspaces([]);
  }

  return (
    <div className="space-y-5">
      <p className="max-w-[52ch] text-sm text-iron">
        This pack stays on this device until you host it. Hosted packs share one
        JSON document. Anyone with the join code or a signed-in email can reopen
        it.
      </p>

      <section className="border border-[#3d342a] bg-board p-4 text-sm">
        <p className="text-iron">This session</p>
        <p className="mt-1 text-lg">
          {mode === "hosted" ? "Shared pack" : "This device only"}
          {hosted ? ` — ${hosted.workspaceName}` : ""}
        </p>
        {hosted?.joinCode && (
          <p className="mt-2 font-mono text-brass">
            Join code (copy now): {hosted.joinCode}
          </p>
        )}
      </section>

      {!configured && (
        <p className="border border-ember/50 bg-ember/10 p-4 text-sm">
          Hosted is off until <span className="font-mono">apps/web/.env.local</span>{" "}
          has VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY. Restart{" "}
          <span className="font-mono">pnpm web:dev</span> after editing env.
        </p>
      )}

      {configured && (
        <>
          <section className="space-y-3 border border-[#3d342a] bg-board p-4">
            <p className="text-iron">Account</p>
            {user ? (
              <p>
                {user.isAnonymous ? "Anonymous session" : user.email ?? user.id}
              </p>
            ) : (
              <p className="text-sm text-iron">
                Not signed in. Local editing is unchanged.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                tone="brass"
                disabled={busy}
                onClick={() =>
                  void run("anonymous sign-in", async () => {
                    await signInAnonymously();
                    await refreshUserAndList();
                  })
                }
              >
                Continue without an account
              </Button>
              {user && (
                <Button
                  disabled={busy}
                  onClick={() =>
                    void run("sign out", async () => {
                      disconnectHosted();
                      setCloudSave(null);
                      await signOutHosted();
                      setUser(null);
                      setWorkspaces([]);
                    })
                  }
                >
                  Sign out
                </Button>
              )}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void run("email sign-in", async () => {
                  await signInWithEmail(email);
                });
              }}
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email for a sign-in link"
                className="field flex-1"
              />
              <Button type="submit" disabled={busy}>
                Send link
              </Button>
            </form>
          </section>

          {user && (
            <>
              <section className="space-y-3 border border-[#3d342a] bg-board p-4">
                <p className="text-iron">Workspace</p>
                <Button
                  tone="brass"
                  className="w-full"
                  disabled={busy}
                  onClick={() =>
                    void run("create workspace", async () => {
                      const created = await createWorkspace(
                        document.name,
                        currentBlob(),
                      );
                      attachCloud(created.id);
                      connectHosted(
                        {
                          workspaceId: created.id,
                          workspaceName: created.name,
                          role: "owner",
                          joinCode: created.joinCode,
                        },
                        currentBlob(),
                      );
                      setWorkspaces(await listWorkspaces());
                    })
                  }
                >
                  Host this pack
                </Button>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run("join workspace", async () => {
                      const joined = await joinWorkspace(joinCode);
                      const loaded = await loadWorkspaceDocument(joined.id);
                      attachCloud(joined.id);
                      connectHosted(
                        {
                          workspaceId: joined.id,
                          workspaceName: loaded.workspace.name,
                          role: joined.role,
                        },
                        loaded.blob,
                      );
                      setJoinCode("");
                      setWorkspaces(await listWorkspaces());
                    });
                  }}
                >
                  <input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder="XXXX-XXXX"
                    className="field flex-1 font-mono"
                  />
                  <Button type="submit" disabled={busy}>
                    Join
                  </Button>
                </form>
                {mode === "hosted" && (
                  <Button
                    className="w-full"
                    onClick={() => {
                      setCloudSave(null);
                      disconnectHosted();
                    }}
                  >
                    Disconnect (keep working locally)
                  </Button>
                )}
              </section>

              {workspaces.length > 0 && (
                <section className="space-y-2">
                  <p className="text-iron">Your workspaces</p>
                  <ul className="space-y-1">
                    {workspaces.map((w) => (
                      <li key={w.id}>
                        <button
                          type="button"
                          disabled={busy}
                          className="row-hit"
                          onClick={() =>
                            void run("open workspace", async () => {
                              const loaded = await loadWorkspaceDocument(w.id);
                              attachCloud(w.id);
                              connectHosted(
                                {
                                  workspaceId: w.id,
                                  workspaceName: loaded.workspace.name,
                                  role: w.role,
                                },
                                loaded.blob,
                              );
                            })
                          }
                        >
                          <span className="font-medium">{w.name}</span>
                          {w.role ? (
                            <span className="ml-2 font-mono text-xs text-iron">
                              {w.role}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
