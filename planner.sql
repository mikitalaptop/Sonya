-- Supabase → SQL Editor → вставить всё → Run. Выполнить один раз.
alter table messages add column if not exists reply jsonb;

create table events (
  id bigint generated always as identity primary key,
  room text not null, day date not null, time text, title text not null, note text,
  added_by text not null, created_at timestamptz default now());
create table wishes (
  id bigint generated always as identity primary key,
  room text not null, kind text not null, title text not null, done boolean not null default false,
  added_by text not null, created_at timestamptz default now());
create table notes (
  id bigint generated always as identity primary key,
  room text not null, title text not null default '', body text not null default '',
  updated_by text, updated_at timestamptz default now());

alter table events enable row level security;
alter table wishes enable row level security;
alter table notes enable row level security;
create policy "pair only" on events for all to authenticated
  using ((auth.jwt() ->> 'email') in ('nikita@sonya-site.com', 'sonya@sonya-site.com'))
  with check ((auth.jwt() ->> 'email') in ('nikita@sonya-site.com', 'sonya@sonya-site.com'));
create policy "pair only" on wishes for all to authenticated
  using ((auth.jwt() ->> 'email') in ('nikita@sonya-site.com', 'sonya@sonya-site.com'))
  with check ((auth.jwt() ->> 'email') in ('nikita@sonya-site.com', 'sonya@sonya-site.com'));
create policy "pair only" on notes for all to authenticated
  using ((auth.jwt() ->> 'email') in ('nikita@sonya-site.com', 'sonya@sonya-site.com'))
  with check ((auth.jwt() ->> 'email') in ('nikita@sonya-site.com', 'sonya@sonya-site.com'));

alter table events replica identity full;
alter table wishes replica identity full;
alter table notes replica identity full;
alter publication supabase_realtime add table events, wishes, notes;
create index on events (room, day);
create index on wishes (room, kind);
create index on notes (room, updated_at desc);
