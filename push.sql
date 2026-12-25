-- Supabase → SQL Editor → вставить → Run. Таблица подписок на уведомления.
create table push_subs (
  id bigint generated always as identity primary key,
  room text not null, who text not null,
  endpoint text not null unique, sub jsonb not null,
  created_at timestamptz default now());
alter table push_subs enable row level security;
create policy "pair only" on push_subs for all to authenticated
  using ((auth.jwt() ->> 'email') in ('nikita@sonya-site.com', 'sonya@sonya-site.com'))
  with check ((auth.jwt() ->> 'email') in ('nikita@sonya-site.com', 'sonya@sonya-site.com'));
