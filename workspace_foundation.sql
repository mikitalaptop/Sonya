-- ЭТАП 3. Фундамент многопользовательских пространств.
-- ВАЖНО: это отдельная добавочная миграция. Она НЕ меняет текущие таблицы
-- playlist/messages/events/wishes/notes и не переключает действующий сайт на новую модель.
-- Не запускать в рабочем Supabase без резервной копии и отдельного тестирования.

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  invited_email text not null check (char_length(trim(invited_email)) between 3 and 320),
  role text not null default 'member' check (role in ('admin', 'member')),
  token_hash text not null unique,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  check (expires_at > created_at)
);

create index if not exists workspace_members_user_idx on public.workspace_members(user_id, workspace_id);
create index if not exists workspace_invites_workspace_idx on public.workspace_invites(workspace_id, created_at desc);
create index if not exists workspace_invites_email_idx on public.workspace_invites(lower(invited_email));

-- SECURITY DEFINER функции позволяют проверять членство без рекурсивных RLS-политик.
create or replace function public.is_workspace_member(target_workspace uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = target_workspace and wm.user_id = auth.uid()
  );
$$;

create or replace function public.has_workspace_role(target_workspace uuid, allowed_roles text[])
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = target_workspace
      and wm.user_id = auth.uid()
      and wm.role = any(allowed_roles)
  );
$$;

revoke all on function public.is_workspace_member(uuid) from public;
revoke all on function public.has_workspace_role(uuid, text[]) from public;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.has_workspace_role(uuid, text[]) to authenticated;

-- Создатель пространства автоматически становится его владельцем.
create or replace function public.add_workspace_creator()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.workspace_members (workspace_id, user_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end;
$$;

drop trigger if exists workspace_creator_membership on public.workspaces;
create trigger workspace_creator_membership
after insert on public.workspaces
for each row execute function public.add_workspace_creator();

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invites enable row level security;

drop policy if exists workspace_select_member on public.workspaces;
create policy workspace_select_member on public.workspaces
for select to authenticated
using (public.is_workspace_member(id));

drop policy if exists workspace_insert_creator on public.workspaces;
create policy workspace_insert_creator on public.workspaces
for insert to authenticated
with check (created_by = auth.uid());

drop policy if exists workspace_update_admin on public.workspaces;
create policy workspace_update_admin on public.workspaces
for update to authenticated
using (public.has_workspace_role(id, array['owner', 'admin']))
with check (public.has_workspace_role(id, array['owner', 'admin']));

drop policy if exists workspace_delete_owner on public.workspaces;
create policy workspace_delete_owner on public.workspaces
for delete to authenticated
using (public.has_workspace_role(id, array['owner']));

drop policy if exists workspace_members_select_member on public.workspace_members;
create policy workspace_members_select_member on public.workspace_members
for select to authenticated
using (public.is_workspace_member(workspace_id));

drop policy if exists workspace_members_manage_admin on public.workspace_members;
create policy workspace_members_manage_admin on public.workspace_members
for all to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin']))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin']));

drop policy if exists workspace_invites_manage_admin on public.workspace_invites;
create policy workspace_invites_manage_admin on public.workspace_invites
for all to authenticated
using (public.has_workspace_role(workspace_id, array['owner', 'admin']))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin']));

drop policy if exists workspace_invites_read_recipient on public.workspace_invites;
create policy workspace_invites_read_recipient on public.workspace_invites
for select to authenticated
using (
  lower(invited_email) = lower(auth.jwt() ->> 'email')
  and accepted_at is null
  and expires_at > now()
);

-- Явно не выдаём доступ anon. Права authenticated ограничены RLS-политиками.
revoke all on public.workspaces from anon;
revoke all on public.workspace_members from anon;
revoke all on public.workspace_invites from anon;
grant select, insert, update, delete on public.workspaces to authenticated;
grant select, insert, update, delete on public.workspace_members to authenticated;
grant select, insert, update, delete on public.workspace_invites to authenticated;
