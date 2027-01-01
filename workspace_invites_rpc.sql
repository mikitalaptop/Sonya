-- ЭТАП 4. Безопасные серверные операции для приглашений в пространства.
-- Запускать только после workspace_foundation.sql и только в тестовом Supabase.
-- Клиент генерирует случайный токен (не менее 32 символов) и передаёт его
-- функциям. В таблице хранится только SHA-256-хеш токена.

create extension if not exists pgcrypto with schema extensions;

create or replace function public.create_workspace_invite(
  p_workspace_id uuid,
  p_invited_email text,
  p_token text,
  p_role text default 'member'
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  new_invite_id uuid;
  normalized_email text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not public.has_workspace_role(p_workspace_id, array['owner', 'admin']) then
    raise exception 'Insufficient workspace permissions';
  end if;

  normalized_email := lower(trim(coalesce(p_invited_email, '')));
  if char_length(normalized_email) < 3 or char_length(normalized_email) > 320
     or position('@' in normalized_email) < 2 then
    raise exception 'Invalid email address';
  end if;

  if p_token is null or char_length(p_token) < 32 or char_length(p_token) > 256 then
    raise exception 'Invalid invitation token';
  end if;

  if p_role not in ('member', 'admin') then
    raise exception 'Invalid invitation role';
  end if;

  insert into public.workspace_invites (
    workspace_id, invited_email, role, token_hash, created_by, expires_at
  ) values (
    p_workspace_id,
    normalized_email,
    p_role,
    encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex'),
    auth.uid(),
    now() + interval '7 days'
  ) returning id into new_invite_id;

  return new_invite_id;
end;
$$;

create or replace function public.accept_workspace_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  current_email text;
  invite_row public.workspace_invites%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  current_email := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  if current_email = '' then
    raise exception 'Account email is unavailable';
  end if;

  if p_token is null or char_length(p_token) < 32 or char_length(p_token) > 256 then
    raise exception 'Invalid or expired invitation';
  end if;

  select * into invite_row
  from public.workspace_invites wi
  where wi.token_hash = encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex')
    and lower(wi.invited_email) = current_email
    and wi.accepted_at is null
    and wi.expires_at > now()
  for update;

  if not found then
    raise exception 'Invalid or expired invitation';
  end if;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (invite_row.workspace_id, auth.uid(), invite_row.role)
  on conflict (workspace_id, user_id) do nothing;

  update public.workspace_invites
  set accepted_at = now()
  where id = invite_row.id;

  return invite_row.workspace_id;
end;
$$;

revoke all on function public.create_workspace_invite(uuid, text, text, text) from public;
revoke all on function public.accept_workspace_invite(text) from public;
grant execute on function public.create_workspace_invite(uuid, text, text, text) to authenticated;
grant execute on function public.accept_workspace_invite(text) to authenticated;
