"use strict";
/* Наши планы: календарь, «хотим» и заметки. Данные в Supabase, обновляются у обоих в реальном времени. */
(() => {
  const P = (id) => document.getElementById(id);
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const LS = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const MONTHS = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const at = (s) => new Date(s + "T00:00:00");
  const label = (s) => at(s).toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });
  const short = (s) => at(s).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
  const until = (s) => { const n = Math.round((at(s) - at(iso(new Date()))) / 864e5); return n === 0 ? "сегодня" : n === 1 ? "завтра" : `через ${n} дн`; };
  const D = { events: [], wishes: [], notes: [] };
  let sb, room, me, started = false, view = new Date(), sel = iso(new Date()), kind = "watch", editing = null;
  const msg = (t) => { P("pl-msg").textContent = t || ""; };

  const putLocal = (t, r) => { const i = D[t].findIndex((x) => x.id === r.id); if (i < 0) D[t].push(r); else D[t][i] = r; };
  async function add(t, row) {
    const { data, error } = await sb.from(t).insert({ room, ...row }).select().single();
    if (error) { msg("Не получилось сохранить. Проверь интернет."); return null; }
    putLocal(t, data); renderAll(); return data;
  }
  async function remove(t, id) {
    const { error } = await sb.from(t).delete().eq("id", id);
    if (error) return msg("Не получилось удалить.");
    D[t] = D[t].filter((x) => x.id !== id); renderAll();
  }

  /* ---- Календарь ---- */
  function renderCal() {
    const y = view.getFullYear(), m = view.getMonth(), g = P("pl-grid"), today = iso(new Date());
    g.textContent = ""; P("pl-title").textContent = `${MONTHS[m]} ${y}`;
    ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].forEach((d) => g.append(mk("span", "wd", d)));
    for (let i = (new Date(y, m, 1).getDay() + 6) % 7; i > 0; i--) g.append(mk("span", "day off"));
    for (let d = 1, n = new Date(y, m + 1, 0).getDate(); d <= n; d++) {
      const s = iso(new Date(y, m, d));
      const b = mk("button", "day" + (s === today ? " today" : "") + (s === sel ? " sel" : "") + (D.events.some((e) => e.day === s) ? " has" : ""), d);
      b.type = "button"; b.onclick = () => { sel = s; renderCal(); renderDay(); }; g.append(b);
    }
  }
  function evRow(e, withDate) {
    const li = mk("li"), t = mk("div", "t"), x = mk("button", "link", "Удалить");
    t.append(mk("b", "", (e.time ? e.time + "  " : "") + e.title),
      mk("small", "", [withDate ? `${short(e.day)}, ${until(e.day)}` : "", e.note, e.added_by].filter(Boolean).join(" · ")));
    x.onclick = () => confirm(`Удалить «${e.title}»?`) && remove("events", e.id);
    li.append(t, x); return li;
  }
  function renderDay() {
    P("pl-dayname").textContent = label(sel);
    const ul = P("pl-day"); ul.textContent = "";
    D.events.filter((e) => e.day === sel).sort((a, b) => (a.time || "").localeCompare(b.time || "")).forEach((e) => ul.append(evRow(e)));
    if (!ul.children.length) ul.append(mk("li", "empty", "На этот день ничего не запланировано"));
  }
  function renderSoon() {
    const ul = P("pl-soon"), today = iso(new Date()); ul.textContent = "";
    D.events.filter((e) => e.day >= today).sort((a, b) => (a.day + (a.time || "")).localeCompare(b.day + (b.time || ""))).slice(0, 5).forEach((e) => ul.append(evRow(e, true)));
    if (!ul.children.length) ul.append(mk("li", "empty", "Пока ничего впереди"));
  }

  /* ---- Хотим ---- */
  function renderWish() {
    const ul = P("pl-wlist"); ul.textContent = "";
    D.wishes.filter((w) => w.kind === kind).sort((a, b) => a.done - b.done || b.id - a.id).forEach((w) => {
      const li = mk("li", w.done ? "done" : ""), t = mk("button", "wt"), x = mk("button", "link", "Удалить");
      t.append(mk("b", "", w.title), mk("small", "", w.added_by));
      t.onclick = async () => { w.done = !w.done; renderWish(); await sb.from("wishes").update({ done: w.done }).eq("id", w.id); };
      x.onclick = () => remove("wishes", w.id); li.append(t, x); ul.append(li);
    });
    if (!ul.children.length) ul.append(mk("li", "empty", "Список пока пуст"));
  }

  /* ---- Заметки ---- */
  function renderNotes() {
    const ul = P("pl-nlist"); ul.textContent = "";
    [...D.notes].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)).forEach((n) => {
      const li = mk("li"), t = mk("button", "wt"), prev = (n.body || "").replace(/\s+/g, " ").slice(0, 80);
      t.append(mk("b", "", n.title || "Без названия"), mk("small", "", prev || "пусто")); t.onclick = () => openNote(n);
      li.append(t); ul.append(li);
    });
    if (!ul.children.length) ul.append(mk("li", "empty", "Заметок пока нет"));
  }
  function openNote(n) {
    editing = n || {}; P("pl-ntitle").value = editing.title || ""; P("pl-nbody").value = editing.body || "";
    P("pl-ndel").hidden = !editing.id; P("pl-ned").hidden = false; P("pl-nwrap").hidden = true; P("pl-ntitle").focus();
  }
  function closeNote() { editing = null; P("pl-ned").hidden = true; P("pl-nwrap").hidden = false; renderNotes(); }
  async function saveNote() {
    const title = P("pl-ntitle").value.trim(), body = P("pl-nbody").value;
    if (!title && !body.trim()) return closeNote();
    if (editing.id) {
      const { data, error } = await sb.from("notes").update({ title, body, updated_by: me, updated_at: new Date().toISOString() }).eq("id", editing.id).select().single();
      if (error) return msg("Не получилось сохранить."); putLocal("notes", data);
    } else if (!(await add("notes", { title, body, updated_by: me }))) return;
    closeNote();
  }

  function renderAll() { renderCal(); renderDay(); renderSoon(); renderWish(); renderNotes(); }
  function bind() {
    P("pl-tabs").onclick = (e) => {
      const t = e.target.dataset.t; if (!t) return;
      P("pl-tabs").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
      ["cal", "wish", "notes"].forEach((k) => { P("pl-" + k).hidden = k !== t; });
    };
    P("pl-prev").onclick = () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); renderCal(); };
    P("pl-next").onclick = () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); renderCal(); };
    P("pl-evform").onsubmit = async (e) => {
      e.preventDefault(); const title = P("pl-evtitle").value.trim(); if (!title) return;
      if (await add("events", { day: sel, time: P("pl-evtime").value || null, title: title.slice(0, 120), note: P("pl-evnote").value.trim().slice(0, 200) || null, added_by: me }))
        ["pl-evtitle", "pl-evtime", "pl-evnote"].forEach((id) => { P(id).value = ""; });
    };
    P("pl-kinds").onclick = (e) => {
      if (!e.target.dataset.k) return; kind = e.target.dataset.k;
      P("pl-kinds").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.k === kind)); renderWish();
    };
    P("pl-wform").onsubmit = async (e) => {
      e.preventDefault(); const title = P("pl-wtitle").value.trim(); if (!title) return;
      if (await add("wishes", { kind, title: title.slice(0, 120), added_by: me })) P("pl-wtitle").value = "";
    };
    P("pl-nnew").onclick = () => openNote(null);
    P("pl-nsave").onclick = saveNote;
    P("pl-nback").onclick = closeNote;
    P("pl-ndel").onclick = () => { if (confirm("Удалить заметку?")) { remove("notes", editing.id); closeNote(); } };
  }
  window.openPlan = async () => {
    if (started) return renderAll();
    room = LS("wcode"); me = LS("who") || "";
    if (!room || !me) return msg("Сначала войди на сайт.");
    started = true; bind();
    try { sb = await getSb(); } catch { started = false; return msg("Нет связи с сервером."); }
    const res = await Promise.all(Object.keys(D).map((t) => sb.from(t).select("*").eq("room", room).limit(1000)));
    if (res.some((r) => r.error)) { started = false; return msg("Таблицы не найдены: выполни planner.sql в Supabase."); }
    Object.keys(D).forEach((t, i) => { D[t] = res[i].data; });
    renderAll();
    const ch = sb.channel("plan-" + room);
    Object.keys(D).forEach((t) => {
      ["INSERT", "UPDATE"].forEach((evt) => ch.on("postgres_changes", { event: evt, schema: "public", table: t, filter: `room=eq.${room}` }, (p) => { putLocal(t, p.new); renderAll(); }));
      ch.on("postgres_changes", { event: "DELETE", schema: "public", table: t }, (p) => { D[t] = D[t].filter((x) => x.id !== p.old.id); renderAll(); });
    });
    ch.subscribe();
  };
})();
