-- Выполнить в Supabase → SQL Editor ПОСЛЕ того, как созданы два пользователя
-- (Authentication → Users). Адреса ниже должны совпадать с ACCOUNTS в data.js.
drop policy if exists "open" on playlist;
drop policy if exists "open" on messages;

create policy "pair only" on playlist for all to authenticated
  using ((auth.jwt() ->> 'email') in ('nikita@sonya-site.com', 'sonya@sonya-site.com'))
  with check ((auth.jwt() ->> 'email') in ('nikita@sonya-site.com', 'sonya@sonya-site.com'));

create policy "pair only" on messages for all to authenticated
  using ((auth.jwt() ->> 'email') in ('nikita@sonya-site.com', 'sonya@sonya-site.com'))
  with check ((auth.jwt() ->> 'email') in ('nikita@sonya-site.com', 'sonya@sonya-site.com'));
