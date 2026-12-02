import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function hostedConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
  );
}

function assertHostedEnv(url: string, key: string): void {
  if (/\/rest(\/|$)/i.test(url) || /\/auth\/v1/i.test(url)) {
    throw new Error(
      "VITE_SUPABASE_URL must be the project origin only, like https://xxxx.supabase.co — not the /rest/v1 API path",
    );
  }
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url.trim())) {
    throw new Error(
      "VITE_SUPABASE_URL should look like https://<project-ref>.supabase.co",
    );
  }
  if (key.startsWith("eyJ")) return;
  if (key.startsWith("sb_publishable_")) return;
  throw new Error(
    "VITE_SUPABASE_ANON_KEY should be the anon public JWT (starts with eyJ) or the publishable key (sb_publishable_…)",
  );
}

let client: SupabaseClient | null = null;

/** Lazy: constructing this does not mean local mode has called the network. */
export function getSupabase(): SupabaseClient {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("Supabase env missing (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)");
  }
  assertHostedEnv(url, key);
  if (!client) {
    client = createClient(url.replace(/\/+$/, ""), key, {
      auth: { persistSession: true, storageKey: "pcp-hosted-auth" },
    });
  }
  return client;
}

export function resetSupabaseClient(): void {
  client = null;
}
