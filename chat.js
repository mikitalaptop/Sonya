"use strict";
/* Мессенджер внутри главной страницы: музыка не прерывается */
(() => {
  const P = (id) => document.getElementById(id);
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const EMO = ["♥", "👍", "😂", "😮"], PAGE = 60, map = new Map();
  const view = P("m-chat"), list = P("msgs"), box = P("in"), coarse = matchMedia("(pointer:coarse)").matches;
  let started = false, me = "", room = "", sb, ch, ready = false, lastTyp = 0, typTimer, oldest = null;

  const atBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 90;
  const bottom = () => { list.scrollTop = list.scrollHeight; };
  function fit() { // высота = видимая область: клавиатура не перекрывает поле ввода
    if (view.hidden) return;
    const stick = atBottom(), v = window.visualViewport;
    view.style.top = (v ? v.offsetTop : 0) + "px"; view.style.bottom = "auto"; view.style.height = (v ? v.height : innerHeight) + "px";
    if (stick) bottom();
  }
  if (window.visualViewport) { visualViewport.addEventListener("resize", fit); visualViewport.addEventListener("scroll", fit); }
  addEventListener("resize", fit);

  function draw(m) {
    const mine = m.sender === me, w = mk("div", "crow " + (mine ? "me" : "them")), b = mk("div", "bub");
    w.dataset.id = m.id;
    if (m.reply) {
      const q = mk("div", "quote"); q.append(mk("b", "", m.reply.name), document.createTextNode(m.reply.text));
      q.onclick = (ev) => { ev.stopPropagation(); const o = map.get(m.reply.id); if (o) { o.el.scrollIntoView({ block: "center", behavior: "smooth" }); o.el.classList.add("flash"); setTimeout(() => o.el.classList.remove("flash"), 1400); } };
      b.append(q);
    }
    b.append(document.createTextNode(m.body));
    const time = new Date(m.created_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    const rx = Object.values(m.reactions || {}).join(" "), act = mk("div", "act");
    EMO.forEach((e) => { const x = mk("button", "", e); x.onclick = () => react(m, e); act.append(x); });
    const rp = mk("button", "", "Ответить"); rp.onclick = () => { setReply(m); w.classList.remove("open"); }; act.append(rp);
    if (mine) { const d = mk("button", "", "Удалить"); d.onclick = () => del(m); act.append(d); }
    b.onclick = () => w.classList.toggle("open");
    w.append(b); if (rx) w.append(mk("div", "rx", rx));
    w.append(mk("small", "", (mine ? "" : m.sender + " · ") + time), act);
    return w;
  }
  function put(m, top) {
    const old = map.get(m.id), el = draw(m);
    if (old) { el.classList.toggle("open", old.el.classList.contains("open")); old.el.replaceWith(el); }
    else if (top) list.insertBefore(el, P("older").nextSibling); else list.append(el);
    map.set(m.id, { m, el });
  }
  const drop = (id) => { const o = map.get(id); if (o) { o.el.remove(); map.delete(id); } };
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
  async function loadOlder(first) {
    let q = sb.from("messages").select("*").eq("room", room).order("id", { ascending: false }).limit(PAGE);
    if (oldest) q = q.lt("id", oldest);
    const { data, error } = await q;
    if (error) { P("cm").textContent = "Не получилось загрузить сообщения."; return; }
    const h = list.scrollHeight;
    data.forEach((m) => put(m, true));
    if (first) { // сообщения, пришедшие, пока сайт был закрыт
      const seen = +LS.get("chat-seen") || 0, n = data.filter((m) => m.sender !== me && m.id > seen).length;
      if (n && view.hidden) setUnread(n);
    }
    if (data.length) oldest = data[data.length - 1].id;
    P("older").hidden = data.length < PAGE;
    if (first) bottom(); else list.scrollTop += list.scrollHeight - h;
  }
  let replyTo = null;
  function setReply(m) { replyTo = { id: m.id, name: m.sender, text: m.body.slice(0, 90) }; P("rname").textContent = m.sender; P("rtext").textContent = replyTo.text; P("rbar").hidden = false; box.focus(); fit(); }
  function clearReply() { replyTo = null; P("rbar").hidden = true; fit(); }
  P("rcancel").onclick = clearReply;
  async function send() {
    const t = box.value.trim(); if (!t) return;
    box.value = ""; grow(); P("cm").textContent = "";
    const { data, error } = await sb.from("messages").insert({ room, sender: me, body: t.slice(0, 2000), ...(replyTo ? { reply: replyTo } : {}) }).select().single();
    if (error) { box.value = t; grow(); P("cm").textContent = "Не отправилось. Проверь интернет."; return; }
    put(data); clearReply(); bottom(); box.focus();
  }
  function grow() { // +2 px рамки, иначе у поля появляется полоса прокрутки
    box.style.height = "auto"; const h = box.scrollHeight + 2;
    box.style.height = Math.min(h, 120) + "px"; box.style.overflowY = h > 120 ? "auto" : "hidden"; fit();
  }

  let unread = 0, actx;
  const setUnread = (n) => {
    unread = n;
    document.querySelectorAll(".cdot").forEach((d) => { d.hidden = !n; d.textContent = n > 9 ? "9+" : n; });
    if (navigator.setAppBadge) { if (n) navigator.setAppBadge(n).catch(() => {}); else navigator.clearAppBadge().catch(() => {}); }
  };
  const markSeen = () => { const ids = [...map.keys()]; if (ids.length) LS.set("chat-seen", Math.max(...ids)); };
  document.addEventListener("pointerdown", () => { actx ??= new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); });
  function ping() {
    if (!actx) return;
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.frequency.value = 660; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.32);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !view.hidden) { setUnread(0); markSeen(); } });

  async function start() {
    started = true;
    try { sb = await getSb(); } catch { started = false; P("cm").textContent = "Не удалось подключиться."; return; }
    P("older").onclick = () => loadOlder(false);
    P("cform").onsubmit = (e) => { e.preventDefault(); send(); };
    P("sendb").onmousedown = (e) => e.preventDefault();
    box.onkeydown = (e) => { if (e.key === "Escape") clearReply(); else if (e.key === "Enter" && (e.ctrlKey || (!e.shiftKey && !coarse))) { e.preventDefault(); send(); } };
    box.oninput = () => { grow(); if (ready && Date.now() - lastTyp > 2000) { lastTyp = Date.now(); ch.send({ type: "broadcast", event: "typing", payload: { who: me } }); } };
    loadOlder(true);
    ch = sb.channel("chat-" + room)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `room=eq.${room}` }, (p) => { const s = atBottom(), theirs = p.new.sender !== me; put(p.new); if (s || !theirs) bottom(); if (theirs && (view.hidden || document.hidden)) { setUnread(unread + 1); ping(); } else markSeen(); })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `room=eq.${room}` }, (p) => put(p.new))
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (p) => drop(p.old.id))
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload.who === me) return;
        P("typing").textContent = `${payload.who} печатает…`;
        clearTimeout(typTimer); typTimer = setTimeout(() => { P("typing").textContent = ""; }, 3000);
      })
      .subscribe((s) => { ready = s === "SUBSCRIBED"; });
  }
  window.initChat = () => { if (started) return; room = LS.get("wcode"); me = LS.get("who") || ""; if (room && me) start(); };
  window.openChat = () => { fit(); setUnread(0); markSeen(); if (window.clearNotifs) clearNotifs(); if (!started) { window.initChat(); if (!started) P("cm").textContent = "Сначала войди на сайт."; } bottom(); };
})();
