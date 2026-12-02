-- Paste into Supabase → SQL Editor → Run (once).
-- One JSONB Game Document per workspace. Join codes are stored hashed, never plaintext.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  join_code_hash text not null unique,
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  document jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  primary key (workspace_id, user_id)
);

create index if not exists workspace_members_user_id_idx
  on public.workspace_members (user_id);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspaces force row level security;
alter table public.workspace_members force row level security;

drop policy if exists "members read workspaces" on public.workspaces;
create policy "members read workspaces"
  on public.workspaces
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.workspace_members m
      where m.workspace_id = workspaces.id
        and m.user_id = auth.uid()
    )
  );

drop policy if exists "members update workspaces" on public.workspaces;
create policy "members update workspaces"
  on public.workspaces
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.workspace_members m
      where m.workspace_id = workspaces.id
        and m.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.workspace_members m
      where m.workspace_id = workspaces.id
        and m.user_id = auth.uid()
    )
  );

drop policy if exists "read own memberships" on public.workspace_members;
create policy "read own memberships"
  on public.workspace_members
  for select
  to authenticated
  using (user_id = auth.uid());

revoke insert, delete on public.workspaces from authenticated, anon;
revoke insert, update, delete on public.workspace_members from authenticated, anon;
grant select, update on public.workspaces to authenticated;
grant select on public.workspace_members to authenticated;

create or replace function public._hash_join_code(p_code text)
returns text
language sql
immutable
as $$
  select encode(
    extensions.digest(
      lower(
        substr(regexp_replace(upper(p_code), '[^A-Z0-9]', '', 'g'), 1, 4)
        || '-'
        || substr(regexp_replace(upper(p_code), '[^A-Z0-9]', '', 'g'), 5, 4)
      ),
      'sha256'
    ),
    'hex'
  );
$$;

create or replace function public.create_workspace(p_name text, p_document jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  uid uuid := auth.uid();
  raw text;
  code text;
  hashed text;
  wid uuid;
  nm text := trim(p_name);
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if nm is null or nm = '' then
    raise exception 'name required';
  end if;
  raw := (
    select string_agg(
      substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (floor(random() * 32))::int, 1),
      ''
    )
    from generate_series(1, 8)
  );
  code := substr(raw, 1, 4) || '-' || substr(raw, 5, 4);
  hashed := public._hash_join_code(code);
  insert into public.workspaces (name, join_code_hash, owner_user_id, document)
  values (nm, hashed, uid, coalesce(p_document, '{}'::jsonb))
  returning id into wid;
  insert into public.workspace_members (workspace_id, user_id, role)
  values (wid, uid, 'owner');
  return jsonb_build_object('id', wid, 'name', nm, 'join_code', code);
end;
$$;

create or replace function public.join_workspace(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  uid uuid := auth.uid();
  hashed text;
  wid uuid;
  wname text;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if length(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) <> 8 then
    raise exception 'invalid join code';
  end if;
  hashed := public._hash_join_code(p_code);
  select id, name into wid, wname
  from public.workspaces
  where join_code_hash = hashed;
  if wid is null then
    raise exception 'unknown join code';
  end if;
  insert into public.workspace_members (workspace_id, user_id, role)
  values (wid, uid, 'member')
  on conflict (workspace_id, user_id) do nothing;
  return jsonb_build_object('id', wid, 'name', wname);
end;
$$;

revoke all on function public.create_workspace(text, jsonb) from public, anon;
revoke all on function public.join_workspace(text) from public, anon;
revoke all on function public._hash_join_code(text) from public, anon, authenticated;
grant execute on function public.create_workspace(text, jsonb) to authenticated;
grant execute on function public.join_workspace(text) to authenticated;
