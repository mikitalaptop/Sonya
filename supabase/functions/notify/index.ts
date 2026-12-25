// Edge Function «notify»: на каждое новое сообщение отправляет уведомление второму человеку.
// Вызывается Database Webhook (таблица messages, событие INSERT).
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

webpush.setVapidDetails("mailto:admin@sonya-site.com", Deno.env.get("VAPID_PUBLIC")!, Deno.env.get("VAPID_PRIVATE")!);
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

Deno.serve(async (req) => {
  const { type, record } = await req.json();
  if (type !== "INSERT" || !record) return new Response("skip");
  const { data: subs } = await sb.from("push_subs").select("id, sub").eq("room", record.room).neq("who", record.sender);
  const payload = JSON.stringify({ title: record.sender, body: String(record.body).slice(0, 140) });
  await Promise.all((subs ?? []).map(async (s) => {
    try { await webpush.sendNotification(s.sub, payload); }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await sb.from("push_subs").delete().eq("id", s.id); }
  }));
  return new Response("ok");
});
