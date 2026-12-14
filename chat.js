"use strict";
const EMO = ["♥", "👍", "😂", "😮"], PAGE = 60;
gate("Наш мессенджер", (room, me) => {
  const app = $("app"), list = $("msgs"), box = $("in");
  app.hidden = false; $("sw").onclick = switchUser;
  const other = me === "Никита" ? "Соня" : "Никита";
  const sb = sbc(), map = new Map(); let oldest = null, ready = false, lastTyp = 0, typTimer;
  const coarse = matchMedia("(pointer:coarse)").matches;

  /* Высота = видимая область: клавиатура телефона не перекрывает поле ввода */
  const atBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 90;
  const bottom = () => { list.scrollTop = list.scrollHeight; };
  function fit() {
    const stick = atBottom();
    app.style.height = (window.visualViewport ? visualViewport.height : innerHeight) + "px";
    scrollTo(0, 0); if (stick) bottom();
  }
  if (window.visualViewport) { visualViewport.addEventListener("resize", fit); visualViewport.addEventListener("scroll", () => scrollTo(0, 0)); }
  addEventListener("resize", fit); fit();

  /* Сообщения */
  function draw(m) {
    const mine = m.sender === me, w = mk("div", "msg " + (mine ? "me" : "them")), b = mk("div", "bub", m.body);
    w.dataset.id = m.id;
    const time = new Date(m.created_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    const rx = Object.values(m.reactions || {}).join(" "), act = mk("div", "act");
    EMO.forEach((e) => { const x = mk("button", "", e); x.onclick = () => react(m, e); act.append(x); });
    if (mine) { const d = mk("button", "", "Удалить"); d.onclick = () => del(m); act.append(d); }
    b.onclick = () => w.classList.toggle("open");
    w.append(b); if (rx) w.append(mk("div", "rx", rx));
    w.append(mk("small", "", (mine ? "" : m.sender + " · ") + time), act);
    return w;
  }
  function put(m, prepend) {
    const old = map.get(m.id), el = draw(m);
    if (old) { el.classList.toggle("open", old.el.classList.contains("open")); old.el.replaceWith(el); }
    else if (prepend === "top") list.insertBefore(el, $("older").nextSibling); else list.append(el);
    map.set(m.id, { m, el });
  }
  async function react(m, e) {
    const r = { ...(m.reactions || {}) }; if (r[me] === e) delete r[me]; else r[me] = e;
    m.reactions = r; put(m);
    await sb.from("messages").update({ reactions: r }).eq("id", m.id);
  }
  async function del(m) {
    if (!confirm("Удалить сообщение?")) return;
    const { error } = await sb.from("messages").delete().eq("id", m.id);
    if (!error) drop(m.id);
  }
  function drop(id) { const o = map.get(id); if (o) { o.el.remove(); map.delete(id); } }

  /* История */
  async function loadOlder(first) {
    let q = sb.from("messages").select("*").eq("room", room).order("id", { ascending: false }).limit(PAGE);
    if (oldest) q = q.lt("id", oldest);
    const { data, error } = await q;
    if (error) { $("cm").textContent = "Не получилось загрузить. Проверь, что выполнен setup.sql."; return; }
    const h = list.scrollHeight;
    data.forEach((m) => put(m, "top"));   // идём от новых к старым, каждое встаёт наверх
    if (data.length) oldest = data[data.length - 1].id;
    $("older").hidden = data.length < PAGE;
    if (first) bottom(); else list.scrollTop += list.scrollHeight - h;
  }
  $("older").onclick = () => loadOlder(false);
  loadOlder(true);

  /* Отправка */
  async function send() {
    const t = box.value.trim(); if (!t) return;
    box.value = ""; grow(); $("cm").textContent = "";
    const { data, error } = await sb.from("messages").insert({ room, sender: me, body: t.slice(0, 2000) }).select().single();
    if (error) { box.value = t; grow(); $("cm").textContent = "Не отправилось. Проверь интернет."; return; }
    put(data); bottom(); box.focus();
  }
  $("cform").onsubmit = (e) => { e.preventDefault(); send(); };
  $("sendb").onmousedown = (e) => e.preventDefault(); // поле не теряет фокус
  box.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !coarse) { e.preventDefault(); send(); } };
  function grow() { box.style.height = "auto"; box.style.height = Math.min(box.scrollHeight, 120) + "px"; fit(); }
  box.oninput = () => {
    grow();
    if (ready && Date.now() - lastTyp > 2000) { lastTyp = Date.now(); ch.send({ type: "broadcast", event: "typing", payload: { who: me } }); }
  };

  /* Realtime */
  const ch = sb.channel("chat-" + room)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `room=eq.${room}` }, (p) => { const stick = atBottom(); put(p.new); if (stick || p.new.sender === me) bottom(); })
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `room=eq.${room}` }, (p) => put(p.new))
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (p) => drop(p.old.id))
    .on("broadcast", { event: "typing" }, ({ payload }) => {
      if (payload.who === me) return;
      $("typing").textContent = `${payload.who} печатает…`;
      clearTimeout(typTimer); typTimer = setTimeout(() => { $("typing").textContent = ""; }, 3000);
    })
    .subscribe((s) => { ready = s === "SUBSCRIBED"; });
});
