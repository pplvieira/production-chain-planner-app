import {
  unwrapWorkspace,
  type GameDocument,
  type WorkspaceBlob,
} from "@pcp/schema";
import { getSupabase } from "./client";

export type HostedWorkspace = {
  id: string;
  name: string;
  role?: string;
  updatedAt?: string;
};

export type CreatedWorkspace = HostedWorkspace & { joinCode: string };

export async function signInAnonymously(): Promise<void> {
  const { error } = await getSupabase().auth.signInAnonymously();
  if (error) throw error;
}

export async function signInWithEmail(email: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: `${window.location.origin}/` },
  });
  if (error) throw error;
}

export async function signOutHosted(): Promise<void> {
  const { error } = await getSupabase().auth.signOut();
  if (error) throw error;
}

export async function currentUser(): Promise<{
  id: string;
  email: string | null;
  isAnonymous: boolean;
} | null> {
  const { data, error } = await getSupabase().auth.getUser();
  if (error) throw error;
  const user = data.user;
  if (!user) return null;
  return {
    id: user.id,
    email: user.email ?? null,
    isAnonymous: Boolean(user.is_anonymous),
  };
}

export async function listWorkspaces(): Promise<HostedWorkspace[]> {
  const supabase = getSupabase();
  const { data: members, error: memberErr } = await supabase
    .from("workspace_members")
    .select("workspace_id, role");
  if (memberErr) throw memberErr;
  if (!members?.length) return [];
  const ids = members.map((m) => m.workspace_id);
  const { data, error } = await supabase
    .from("workspaces")
    .select("id, name, updated_at")
    .in("id", ids);
  if (error) throw error;
  const roleById = new Map(members.map((m) => [m.workspace_id, m.role]));
  return (data ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    role: roleById.get(row.id as string),
    updatedAt: row.updated_at as string | undefined,
  }));
}

function asPersistable(
  blob: WorkspaceBlob | GameDocument,
): WorkspaceBlob {
  if (
    blob &&
    typeof blob === "object" &&
    "dataType" in blob &&
    blob.dataType === "workspace-blob"
  ) {
    return blob;
  }
  return unwrapWorkspace(blob);
}

export async function createWorkspace(
  name: string,
  blob: WorkspaceBlob | GameDocument,
): Promise<CreatedWorkspace> {
  const document = asPersistable(blob);
  const { data, error } = await getSupabase().rpc("create_workspace", {
    p_name: name,
    p_document: document,
  });
  if (error) throw error;
  const row = (typeof data === "string" ? JSON.parse(data) : data) as {
    id: string;
    name: string;
    join_code: string;
  };
  return { id: row.id, name: row.name, joinCode: row.join_code, role: "owner" };
}

export async function joinWorkspace(code: string): Promise<HostedWorkspace> {
  const { data, error } = await getSupabase().rpc("join_workspace", {
    p_code: code,
  });
  if (error) throw error;
  const row = (typeof data === "string" ? JSON.parse(data) : data) as {
    id: string;
    name: string;
  };
  return { id: row.id, name: row.name, role: "member" };
}

export async function loadWorkspaceDocument(
  workspaceId: string,
): Promise<{ workspace: HostedWorkspace; blob: WorkspaceBlob }> {
  const { data, error } = await getSupabase()
    .from("workspaces")
    .select("id, name, document")
    .eq("id", workspaceId)
    .single();
  if (error) throw error;
  return {
    workspace: { id: data.id as string, name: data.name as string },
    blob: unwrapWorkspace(data.document),
  };
}

export async function saveWorkspaceDocument(
  workspaceId: string,
  blob: WorkspaceBlob | GameDocument,
): Promise<void> {
  const document = asPersistable(blob);
  const { error } = await getSupabase()
    .from("workspaces")
    .update({
      document,
      updated_at: new Date().toISOString(),
    })
    .eq("id", workspaceId);
  if (error) throw error;
}
