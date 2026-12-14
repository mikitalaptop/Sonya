-- Supabase → SQL Editor → вставить всё → Run
create table playlist (
  id bigint generated always as identity primary key,
  room text not null, url text not null, title text not null,
  kind text not null, added_by text not null, created_at timestamptz default now());
create table messages (
  id bigint generated always as identity primary key,
  room text not null, sender text not null, body text not null,
  reactions jsonb not null default '{}', created_at timestamptz default now());
create index on playlist (room, id);
create index on messages (room, id desc);
alter table playlist enable row level security;
alter table messages enable row level security;
create policy "open" on playlist for all to anon using (true) with check (true);
create policy "open" on messages for all to anon using (true) with check (true);
alter table playlist replica identity full;
alter table messages replica identity full;
alter publication supabase_realtime add table playlist, messages;
