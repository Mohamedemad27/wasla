"use strict";
const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------------- icons ----------------
const ICONS = {
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  newChat: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  shield: '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6Z"/>',
  chevron: '<path d="m7 10 5 5 5-5"/>',
  chevRight: '<path d="m9 6 6 6-6 6"/>',
  mic: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  terminal: '<path d="m5 8 4 4-4 4M12 17h7"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6"/>',
  pencil: '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01"/>',
  tool: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4Z"/>',
  brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a2 2 0 0 0-3-1Z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
  dot: '<circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  fingerprint: '<path d="M12 11v3a8 8 0 0 1-1.5 4.6"/><path d="M8.5 13.5a13 13 0 0 1-1 4"/><path d="M15.5 12v1.5a12 12 0 0 1-.8 4.5"/><path d="M5.2 15.5A14 14 0 0 0 5.5 12a6.5 6.5 0 0 1 11.2-4.5"/><path d="M18.6 10.5c.3.5.4 1 .4 1.5v1.3"/><path d="M8.5 9.2A4 4 0 0 1 16 11"/><path d="M3 9a9.5 9.5 0 0 1 4.5-5"/><path d="M12 2.5a9.5 9.5 0 0 1 8 4.5"/>',
  spark: '<path d="M12 1.5c.4 0 .7.3.8.7l1 6.3 4.6-4.4a.8.8 0 0 1 1.2 1.1l-3.8 5.2 6.4-.4a.8.8 0 0 1 .2 1.6l-6.2 1.6 5 4a.8.8 0 0 1-.9 1.3l-5.6-3.1.9 6.3a.8.8 0 0 1-1.6.3L12 16l-2 6a.8.8 0 0 1-1.6-.3l.9-6.3-5.6 3.1a.8.8 0 0 1-.9-1.3l5-4-6.2-1.6a.8.8 0 0 1 .2-1.6l6.4.4-3.8-5.2a.8.8 0 0 1 1.2-1.1l4.6 4.4 1-6.3c.1-.4.4-.7.8-.7Z"/>',
};
function icon(name) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "i"); s.innerHTML = ICONS[name] || "";
  return s;
}
function hydrateIcons(root = document) { root.querySelectorAll("[data-icon]").forEach((e) => { if (!e.firstChild) e.append(icon(e.dataset.icon)); }); }
hydrateIcons();

// ---------------- API ----------------
// The unlock key lives only in memory: reopening or reloading the app asks for the PIN or fingerprint again.
let unlockKey = null;
async function api(path, body) {
  const headers = unlockKey ? { "x-unlock": unlockKey } : {};
  const r = await fetch(path, body === undefined ? { credentials: "same-origin", headers } : {
    method: "POST", credentials: "same-origin", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(body),
  });
  if (r.status === 401 && !path.startsWith("/api/login") && !path.startsWith("/api/passkey/login")) { if (unlockKey) lockApp(); throw new Error("login required"); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || r.statusText);
  if (data.unlock) unlockKey = data.unlock;
  return data;
}
function showLogin() {
  $("#login").classList.remove("hidden"); $("#app").classList.add("hidden");
  stopMic?.();
}
function lockApp() {
  unlockKey = null;
  if (state.ws) { state.ws.onclose = null; state.ws.close(); state.ws = null; }
  showLoginScreen();
}
function showApp() { $("#login").classList.add("hidden"); $("#app").classList.remove("hidden"); }

// ---------------- state ----------------
const state = {
  sessions: [],
  layout: null,    // the Claude app's sidebar layout, or null to group by folder
  cur: null,       // {key, sessionId, cwd, title, isNew}
  ws: null,
  status: "idle",
  images: [],
  streamEl: null,
  rows: new Map(), // tool_use_id -> row element
  group: null,     // the tool group that new tool rows join
  rendered: [],    // uuids of stored items currently drawn
};
const BUSY = ["running", "starting", "waiting"];

// ---------------- markdown ----------------
function md(src) {
  const blocks = [];
  src = src.replace(/```([\w+-]*)\n?([\s\S]*?)(```|$)/g, (_, lang, code) => {
    blocks.push(`<pre><code>${esc(code.replace(/\n$/, ""))}</code></pre>`);
    return `\u0000${blocks.length - 1}\u0000`;
  });
  const inline = (t) => esc(t)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/(^|[^*\w])\*([^*\n]+)\*/g, "$1<i>$2</i>")
    .replace(/~~([^~]+)~~/g, "<s>$1</s>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "<code>$1</code>");
  let html = "", lists = [], para = [], table = [], quote = [], gap = false;
  const flushPara = () => { if (para.length) { html += `<p dir="auto">${para.map(inline).join("<br>")}</p>`; para = []; } };
  const flushList = (to = 0) => { while (lists.length > to) html += `</li></${lists.pop().tag}>`; };
  const flushTable = () => {
    if (!table.length) return;
    const rows = table.filter((r) => !/^\s*\|?\s*:?-{2,}/.test(r));
    const cells = (r) => r.replace(/^\s*\||\|\s*$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
    html += "<table>" + rows.map((r, i) => "<tr>" + cells(r).map((c) => `<${i ? "td" : "th"} dir="auto">${inline(c)}</${i ? "td" : "th"}>`).join("") + "</tr>").join("") + "</table>";
    table = [];
  };
  const flushQuote = () => { if (quote.length) { const q = quote; quote = []; html += `<blockquote dir="auto">${md(q.join("\n"))}</blockquote>`; } };
  for (const line of src.split("\n")) {
    let m;
    if ((m = line.match(/^\s*>\s?(.*)/))) { flushPara(); flushList(); flushTable(); quote.push(m[1].replace(/\u0000(\d+)\u0000/g, "")); continue; } else flushQuote();
    if (/^\s*\u0000\d+\u0000$/.test(line)) { flushPara(); if (!/^\s/.test(line)) flushList(); flushTable(); html += line.trim(); continue; }
    if (/^\s*\|.*\|\s*$/.test(line)) { flushPara(); flushList(); table.push(line); continue; } else flushTable();
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flushPara(); flushList(); html += "<hr>"; continue; }
    if ((m = line.match(/^(#{1,4})\s+(.*)/))) { flushPara(); flushList(); const n = Math.min(m[1].length + 1, 3); html += `<h${n} dir="auto">${inline(m[2])}</h${n}>`; continue; }
    if ((m = line.match(/^(\s*)(?:([-*+])|(\d+)[.)])\s+(.*)/))) {
      flushPara();
      const at = m[1].length, tag = m[2] ? "ul" : "ol";
      while (lists.length && lists[lists.length - 1].at > at) flushList(lists.length - 1);
      const top = lists[lists.length - 1];
      if (top && at - top.at < 2 && top.tag === tag) html += "</li>";
      else { if (top && at - top.at < 2) flushList(lists.length - 1); html += `<${tag} dir="auto"${m[3] && m[3] !== "1" ? ` start="${+m[3]}"` : ""}>`; lists.push({ tag, at }); }
      html += "<li>" + inline(m[4].replace(/^\[([ xX])\]\s/, (_, x) => (x === " " ? "☐ " : "☑ ")));
      gap = false; continue;
    }
    if (!line.trim()) { flushPara(); gap = true; continue; }
    if (lists.length && (/^\s{2,}/.test(line) || !gap)) { html += "<br>" + inline(line.trim()); continue; }
    flushList(); para.push(line); gap = false;
  }
  flushPara(); flushList(); flushTable(); flushQuote();
  return html.replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[+i]);
}

// ---------------- helpers ----------------
const base = (p) => (p || "").split(/[\\/]/).filter(Boolean).pop() || p || "";
function timeAgo(ms) {
  const s = (Date.now() - ms) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return Math.floor(s / 60) + "m";
  if (s < 86400) return Math.floor(s / 3600) + "h";
  if (s < 604800) return Math.floor(s / 86400) + "d";
  return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
const scroller = () => $("#scroller");
function nearBottom() { const b = scroller(); return b.scrollHeight - b.scrollTop - b.clientHeight < 200; }
function scrollDown(force) { if (force || nearBottom()) requestAnimationFrame(() => { const b = scroller(); b.scrollTop = b.scrollHeight; }); }

// ---------------- drawer & session list ----------------
function openDrawer(open) { $("#drawer").classList.toggle("open", open); $("#scrim").classList.toggle("open", open); if (open) loadSessions(); }
$("#menuBtn").onclick = () => openDrawer(true);
$("#scrim").onclick = () => openDrawer(false);

// Swipe right anywhere on the chat to open the menu, left to close it. The menu follows the finger.
{
  const drawer = $("#drawer"), scrim = $("#scrim");
  const wide = matchMedia("(min-width: 900px)");
  let g = null;
  // Swiping inside something that is itself scrolled sideways (code, tables) scrolls that instead.
  const scrolledSideways = (n) => {
    for (; n && n !== document.body; n = n.parentElement) {
      if (n.scrollWidth > n.clientWidth + 1 && n.scrollLeft > 0 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true;
    }
    return false;
  };
  const start = (e) => {
    if (g?.on) finish(false);
    g = null;
    const t = e.target instanceof Element ? e.target : e.target.parentElement;
    if (wide.matches || e.touches.length !== 1 || t.closest("select")) return;
    const open = drawer.classList.contains("open");
    if (!open && (scrolledSideways(t) || String(getSelection()))) return;
    const p = e.touches[0];
    g = { x: p.clientX, y: p.clientY, open, on: false, dx: 0, lastX: p.clientX, lastT: e.timeStamp, v: 0 };
  };
  const move = (e) => {
    if (!g) return;
    if (e.touches.length !== 1) { if (g.on) finish(false); g = null; return; }
    const p = e.touches[0], dx = p.clientX - g.x, dy = p.clientY - g.y;
    if (!g.on) {
      if (Math.hypot(dx, dy) < 10) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.5 || (g.open ? dx > 0 : dx < 0) || !e.cancelable) { g = null; return; }
      g.on = true; g.w = drawer.offsetWidth; g.x = p.clientX;
      drawer.classList.add("dragging"); scrim.classList.add("dragging");
      if (!g.open) document.activeElement?.blur();
    }
    e.preventDefault();
    g.dx = p.clientX - g.x;
    const dt = e.timeStamp - g.lastT;
    if (dt > 0) { g.v = (p.clientX - g.lastX) / dt; g.lastX = p.clientX; g.lastT = e.timeStamp; }
    const shown = Math.max(0, Math.min(g.w, (g.open ? g.w : 0) + g.dx));
    drawer.style.transform = `translateX(${shown - g.w}px)`;
    scrim.style.opacity = shown / g.w;
  };
  const finish = (decide) => {
    drawer.classList.remove("dragging"); scrim.classList.remove("dragging");
    drawer.style.transform = ""; scrim.style.opacity = "";
    let open = g.open;
    if (decide) open = Math.abs(g.v) > 0.3 ? g.v > 0 : (g.open ? g.w : 0) + g.dx > g.w * (g.open ? 0.65 : 0.35);
    if (open !== g.open) openDrawer(open);
  };
  for (const n of [$(".main"), drawer, scrim]) {
    n.addEventListener("touchstart", start, { passive: true });
    n.addEventListener("touchmove", move, { passive: false });
    n.addEventListener("touchend", () => { if (g?.on) finish(true); g = null; });
    n.addEventListener("touchcancel", () => { if (g?.on) finish(false); g = null; });
  }
}

async function loadSessions() {
  try { const r = await api("/api/sidebar"); state.sessions = r.sessions; state.layout = r.layout; } catch { return; }
  $("#hideScratchRow").classList.toggle("hidden", !!state.layout);
  renderSessions();
}
let listTimer;
function loadSessionsSoon() { clearTimeout(listTimer); listTimer = setTimeout(loadSessions, 400); }

// Projects start minimized; the ones you open stay open on this phone.
const openProjects = new Set(JSON.parse(localStorage.getItem("cr_open_projects") || "[]"));
function toggleProject(key) {
  openProjects.has(key) ? openProjects.delete(key) : openProjects.add(key);
  localStorage.setItem("cr_open_projects", JSON.stringify([...openProjects]));
  renderSessions();
}
function sessionRow(s, depth) {
  const b = el("button", "s-item" + (state.cur?.sessionId === s.id ? " active" : ""));
  b.style.setProperty("--depth", depth);
  const t = el("span", "t", s.title); t.dir = "auto";
  b.append(t);
  if (s.live && s.live !== "idle") b.append(el("span", "live " + s.live));
  b.onclick = () => { openDrawer(false); openSession({ key: s.id, sessionId: s.id, cwd: s.cwd, title: s.title, branch: s.branch, fromApp: s.fromApp }); };
  return b;
}
// Without the Claude app's data: one project per folder, newest first.
function folderLayout() {
  const groups = new Map();
  for (const s of state.sessions) { if (!groups.has(s.cwd)) groups.set(s.cwd, { key: s.cwd, name: base(s.cwd) || "No folder", rows: [] }); groups.get(s.cwd).rows.push({ id: s.id, depth: 0 }); }
  return [{ id: "sessions", name: "Projects", projects: [...groups.values()] }];
}
function renderSessions() {
  const q = $("#search").value.trim().toLowerCase();
  const list = $("#sessionList"), top = list.scrollTop;
  list.innerHTML = "";
  const byId = new Map(state.sessions.map((s) => [s.id, s]));
  const pick = (rows, name = "") => rows.map((r) => ({ ...r, s: byId.get(r.id) }))
    .filter((r) => r.s && (!q || r.s.title.toLowerCase().includes(q) || r.s.cwd.toLowerCase().includes(q) || name.toLowerCase().includes(q)));
  for (const sec of state.layout || folderLayout()) {
    const parts = [];
    if (sec.projects) {
      for (const p of sec.projects) {
        const rows = pick(p.rows, p.name);
        if (!rows.length) continue;
        const open = !!q || openProjects.has(p.key); // a search opens every match
        const h = el("button", "folder-head" + (open ? " open" : "")); h.setAttribute("aria-expanded", open);
        const chev = icon("chevRight"); chev.classList.add("chev");
        const name = el("span", "t", p.name); name.dir = "auto";
        h.append(icon("folder"), name);
        if (!open && rows.some((r) => r.s.live && r.s.live !== "idle")) h.append(el("span", "live " + (rows.some((r) => r.s.live === "waiting") ? "waiting" : "running")));
        h.append(chev);
        h.onclick = () => toggleProject(p.key);
        parts.push(h);
        if (open) for (const r of rows) parts.push(sessionRow(r.s, r.depth + 1));
      }
    } else for (const r of pick(sec.rows)) parts.push(sessionRow(r.s, r.depth));
    if (parts.length) list.append(el("div", "drawer-label", sec.name), ...parts);
  }
  if (!list.childElementCount) list.append(el("p", "muted", q ? "No matches." : "No sessions yet."));
  list.scrollTop = top;
}
$("#search").oninput = renderSessions;

// ---------------- folder picker ----------------
let pickedDir = null;
async function openPicker() {
  $("#picker").classList.remove("hidden");
  if (!state.sessions.length) await loadSessions();
  const recent = [...new Set(state.sessions.map((s) => s.cwd).filter(Boolean))].slice(0, 10);
  const rl = $("#recentFolders"); rl.innerHTML = "";
  for (const d of recent) rl.append(folderRow(base(d), d, () => chooseFolder(d)));
  if (!recent.length) rl.append(el("p", "muted", "None yet."));
  browse("");
}
function folderRow(name, sub, onclick, ic = "folder") {
  const b = el("button", "f-row"); b.append(icon(ic));
  const t = el("span", "t", name); if (sub) t.append(el("small", null, sub));
  b.append(t); b.onclick = onclick; return b;
}
async function browse(dir) {
  const r = await api("/api/browse?dir=" + encodeURIComponent(dir));
  pickedDir = r.dir || null;
  $("#browsePath").textContent = r.dir || "Choose a drive";
  $("#useFolderBtn").disabled = !r.dir;
  const bl = $("#browseList"); bl.innerHTML = "";
  if (r.parent !== null && r.dir) bl.append(folderRow("..", null, () => browse(r.parent), "up"));
  for (const e of r.entries) bl.append(folderRow(e.name, null, () => browse(e.path)));
}
function chooseFolder(dir) {
  $("#picker").classList.add("hidden");
  localStorage.setItem("cr_folder", dir);
  if (state.cur?.isNew) { state.cur.cwd = dir; updateHeader(); }
  else newSession(dir);
}
$("#pickerClose").onclick = () => $("#picker").classList.add("hidden");
$("#useFolderBtn").onclick = () => pickedDir && chooseFolder(pickedDir);
$("#folderChip").onclick = openPicker;

// ---------------- conversation ----------------
function newSession(cwd) {
  cwd = cwd || localStorage.getItem("cr_folder") || "";
  openSession({ key: "new-" + crypto.randomUUID(), sessionId: null, cwd, title: "", isNew: true });
}
$("#newBtn").onclick = () => { openDrawer(false); newSession(); };
$("#newTopBtn").onclick = () => newSession();

function updateHeader() {
  const c = state.cur;
  $("#chatTitle").textContent = c?.isNew ? "New session" : (c?.title || "Session");
  const sub = $("#chatSub"); sub.innerHTML = "";
  if (c?.cwd) { sub.append(icon("folder"), el("span", null, base(c.cwd))); if (c.branch && c.branch !== "HEAD") sub.append(el("span", null, "· " + c.branch)); }
  $("#folderChip").classList.toggle("hidden", !c?.isNew);
  $("#folderLabel").textContent = c?.cwd ? base(c.cwd) : "Choose folder";
  $("#empty").classList.toggle("hidden", !c?.isNew || $("#messages").childElementCount > 0);
  $("#input").placeholder = c?.isNew ? "How can I help you today?" : "Reply to Claude";
}

function resetThread() {
  $("#messages").innerHTML = "";
  $("#tail").innerHTML = "";
  state.rows = new Map(); state.group = null; state.streamEl = null; state.rendered = [];
}

async function openSession(s) {
  state.cur = s; state.question = null; setElsewhere(null);
  state.images = []; renderAttachments();
  resetThread();
  setStatus("idle");
  updateHeader();
  localStorage.setItem("cr_last", JSON.stringify({ sessionId: s.sessionId, cwd: s.cwd, title: s.title }));
  if (s.sessionId) {
    try { await syncHistory(true); } catch (e) { note("Could not load this session: " + e.message, true); }
  }
  wsSend({ t: "watch", key: s.key });
  sendViewing();
  scrollDown(true);
  renderSessions();
}

// Draw the stored transcript. Appends only what is new when the start matches what is drawn.
let syncing = null, syncAgain = false;
async function syncHistory(force, more = 0) {
  const s = state.cur;
  if (!s?.sessionId) return;
  if (syncing) { syncAgain = true; return syncing; }
  const from = state.rendered[0];
  syncing = (async () => {
    const r = await api(`/api/sessions/${s.sessionId}/messages` + (from ? `?from=${encodeURIComponent(from)}&more=${more}` : ""));
    if (state.cur !== s) return;
    const items = r.messages;
    const drawn = state.rendered;
    const stillPrefix = drawn.length <= items.length && drawn.every((u, i) => items[i].uuid === u);
    const stick = nearBottom(), below = scroller().scrollHeight - scroller().scrollTop;
    if (force || !stillPrefix) {
      const keepCards = [...$("#messages").querySelectorAll(".card:not(.done)")];
      const opened = new Set([...$("#messages").querySelectorAll(".tools[data-touched].open")].map((g) => g.dataset.first));
      resetThread();
      if (r.earlier) {
        const b = el("button", "earlier", "Show earlier messages");
        b.onclick = () => { b.disabled = true; b.textContent = "Loading…"; syncHistory(true, 400).catch(() => { b.disabled = false; b.textContent = "Show earlier messages"; }); };
        $("#messages").append(b);
      }
      for (const m of items) renderStored(m);
      for (const g of $("#messages").querySelectorAll(".tools")) if (opened.has(g.dataset.first)) { g.classList.add("open"); g.dataset.touched = "1"; }
      for (const c of keepCards) $("#messages").append(c);
    } else {
      if (state.streamEl && items.length > drawn.length) endStream();
      for (const m of items.slice(drawn.length)) renderStored(m);
    }
    state.rendered = items.map((m) => m.uuid);
    s.version = r.version;
    setElsewhere(r.question?.onPc ? "question" : r.elsewhere);
    renderTail(r);
    updateHeader();
    if (more) scroller().scrollTop = scroller().scrollHeight - below;
    else if (stick || !drawn.length) scrollDown(true);
  })();
  try { await syncing; } finally {
    syncing = null;
    if (syncAgain) { syncAgain = false; syncHistory(); }
  }
}

function renderStored(m) {
  if (m.role === "user") addUser(m.content, m.uuid);
  else if (m.role === "assistant") addAssistant(m.content);
  else if (m.role === "tool_results") applyToolResults(m.results);
  else if (m.role === "summary") note("Earlier messages were summarized for Claude");
}

// Claude is working on this chat on the PC (in the Claude app or a terminal), not from Wasla.
function setElsewhere(where) {
  state.elsewhere = where || null;
  setStatus(state.status || "idle");
}
// Below the last message: the task list, and a question Claude left open.
function renderTail(r) {
  const tail = $("#tail"), busy = BUSY.includes(state.status) || !!r.elsewhere;
  const typed = tail.querySelector(".q-card")?.dataset.id === r.question?.id ? [...tail.querySelectorAll(".opt.sel")].map((b) => b.dataset.v) : [];
  tail.innerHTML = "";
  if (r.plan?.length) {
    const done = r.plan.filter((p) => p.status === "completed").length;
    const box = el("details", "plan"); box.open = busy || done < r.plan.length;
    box.append(el("summary", null, `Tasks ${done}/${r.plan.length}`));
    for (const p of r.plan) {
      const row = el("div", "plan-row " + (p.status || "pending")); row.dir = "auto";
      row.append(el("span", "mark", p.status === "completed" ? "✓" : p.status === "in_progress" ? "●" : "○"), el("span", null, p.text));
      box.append(row);
    }
    tail.append(box);
  }
  const q = r.question;
  if (!q || (q.kind === "next" && busy)) return;
  const card = el("div", "card q-card"); card.dataset.id = q.id;
  if (q.kind === "next") {
    if (q.recap) { const d = el("div", "card-reason", q.recap); d.dir = "auto"; card.append(d); }
    const t = el("div", "q-text strong", q.text); t.dir = "auto"; card.append(t);
    const acts = el("div", "q-acts");
    q.options.forEach((o, i) => { const b = el("button", "btn" + (i ? "" : " primary"), o); b.dir = "auto"; b.onclick = () => { if (sendText(o)) tail.innerHTML = ""; }; acts.append(b); });
    card.append(acts);
  } else {
    const title = el("div", "card-title"); title.append(icon("alert"), el("span", null, "Claude has a question")); card.append(title);
    const picked = q.questions.map(() => new Set());
    q.questions.forEach((x, i) => {
      const d = el("div", "q"); const t = el("div", "q-text", x.text); t.dir = "auto"; d.append(t);
      for (const o of x.options) {
        const b = el("button", "opt"); b.dir = "auto"; b.disabled = q.onPc; b.dataset.v = i + ":" + o.label; b.append(document.createTextNode(o.label));
        if (o.description) b.append(el("small", null, o.description));
        if (typed.includes(b.dataset.v)) { picked[i].add(o.label); b.classList.add("sel"); }
        b.onclick = () => {
          if (!x.multi) { picked[i].clear(); d.querySelectorAll(".opt").forEach((y) => y.classList.remove("sel")); }
          if (picked[i].has(o.label)) picked[i].delete(o.label); else picked[i].add(o.label);
          b.classList.toggle("sel", picked[i].has(o.label));
        };
        d.append(b);
      }
      card.append(d);
    });
    if (q.onPc) card.append(el("div", "card-reason", "Claude is waiting for this answer on your PC. Answer it there: it can't be sent from the phone."));
    else {
      const ok = el("button", "btn primary", "Send answer");
      ok.onclick = () => {
        const lines = q.questions.map((x, i) => (picked[i].size ? (q.questions.length > 1 ? x.text + " " : "") + [...picked[i]].join(", ") : "")).filter(Boolean);
        if (lines.length && sendText(lines.join("\n"))) tail.innerHTML = "";
      };
      const acts = el("div", "q-acts"); acts.append(ok); card.append(acts);
    }
  }
  tail.append(card);
}
function sendText(t) {
  if (input.value.trim() || state.images.length) { note("Send or clear what you typed first.", true); return false; }
  input.value = t; sendMsg(); return true;
}

function note(text, isErr) { $("#messages").append(el("div", "note" + (isErr ? " error" : ""), text)); state.group = null; scrollDown(); }

function cleanUserText(t) {
  t = t.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, "").replace(/<!-- reply\b[^>]*-->\n?/g, "");
  const cmd = t.match(/<command-name>([^<]+)<\/command-name>/);
  if (cmd) return { command: cmd[1] };
  if (/^(<(local-command|command-|task-notification|ide_|side-sessions-event|ci-monitor-event)|\[SYSTEM NOTIFICATION)/.test(t.trim())) return null;
  return { text: t.trim() };
}
function chatImage(uuid, n) {
  const img = el("img"); img.alt = "Image"; img.loading = "lazy";
  const id = state.cur.sessionId;
  const show = async () => {
    try {
      const r = await fetch(`/api/sessions/${id}/image/${uuid}/${n}`, { headers: { "x-unlock": unlockKey } });
      if (!r.ok) throw 0;
      const url = URL.createObjectURL(await r.blob());
      img.onload = () => URL.revokeObjectURL(url);
      img.src = url;
    } catch { img.replaceWith(el("span", "img-tag", "Image")); }
  };
  img.onclick = () => img.classList.toggle("big");
  new IntersectionObserver((e, o) => { if (e.some((x) => x.isIntersecting)) { o.disconnect(); show(); } }, { rootMargin: "600px" }).observe(img);
  return img;
}
function addUser(content, uuid) {
  const d = el("div", "msg-user"); d.dir = "auto";
  for (const c of content || []) {
    if (c.type === "text") {
      const r = cleanUserText(c.text);
      if (!r) continue;
      if (r.command) { note(r.command); continue; }
      if (r.text === "[Request interrupted by user]" || r.text.startsWith("[Request interrupted")) { note("Interrupted"); continue; }
      // Lines you quoted from Claude's message come first, marked with ">".
      if (r.text) for (const part of r.text.split(/((?:^>.*(?:\n|$))+)/m)) {
        if (!part.trim()) continue;
        if (part.startsWith(">")) { const q = el("div", "quote", part.replace(/^> ?/gm, "").trim()); q.dir = "auto"; d.append(q); }
        else d.append(document.createTextNode(part.trim()));
      }
    } else if (c.type === "image" && uuid && state.cur?.sessionId) d.prepend(chatImage(uuid, c.n));
    else if (c.type === "image") {
      const t = el("div", "img-tag"); t.append(icon("image"), el("span", null, "Image")); d.prepend(t);
    }
  }
  if (!d.childNodes.length) return;
  $("#messages").append(d);
  state.group = null;
  $("#empty").classList.add("hidden");
  scrollDown(true);
}

// ---- tools ----
const short = (p) => base(String(p || ""));
function describe(name, input) {
  input = input || {};
  const n = name.replace(/^mcp__.+?__/, "");
  switch (name) {
    case "Bash": case "PowerShell": return { ic: "terminal", verb: input.description || "Ran", arg: input.description ? "" : input.command, kind: "command" };
    case "Read": return { ic: "file", verb: "Read", arg: short(input.file_path), kind: "read" };
    case "Edit": case "MultiEdit": return { ic: "pencil", verb: "Edited", arg: short(input.file_path), kind: "edit" };
    case "Write": return { ic: "pencil", verb: "Wrote", arg: short(input.file_path), kind: "edit" };
    case "NotebookEdit": return { ic: "pencil", verb: "Edited", arg: short(input.notebook_path), kind: "edit" };
    case "Grep": return { ic: "search", verb: "Searched", arg: input.pattern, kind: "search" };
    case "Glob": return { ic: "search", verb: "Found files", arg: input.pattern, kind: "search" };
    case "WebFetch": return { ic: "globe", verb: "Fetched", arg: input.url, kind: "web" };
    case "WebSearch": return { ic: "globe", verb: "Searched the web", arg: input.query, kind: "web" };
    case "Agent": case "Task": return { ic: "bot", verb: "Agent", arg: input.description, kind: "agent" };
    case "TodoWrite": return { ic: "list", verb: "Updated tasks", arg: "", kind: "other" };
    case "Skill": return { ic: "tool", verb: "Skill", arg: input.skill, kind: "other" };
    case "ToolSearch": return { ic: "search", verb: "Loaded tools", arg: "", kind: "other" };
  }
  const first = input.command || input.file_path || input.path || input.url || input.query || input.pattern || input.description || "";
  return { ic: "tool", verb: n.replace(/_/g, " "), arg: String(first).split("\n")[0], kind: "other" };
}
function groupSummary(group) {
  const counts = {};
  for (const r of group.querySelectorAll(".row")) counts[r.dataset.kind] = (counts[r.dataset.kind] || 0) + 1;
  const parts = [];
  const add = (k, one, many) => { if (counts[k]) parts.push(counts[k] === 1 ? one : many.replace("#", counts[k])); };
  add("command", "Ran a command", "Ran # commands");
  add("read", "read a file", "read # files");
  add("edit", "edited a file", "edited # files");
  add("search", "searched", "searched # times");
  add("web", "browsed the web", "browsed # pages");
  add("agent", "ran an agent", "ran # agents");
  add("thinking", "thought", "thought");
  add("other", "used a tool", "used # tools");
  const s = parts.join(", ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function ensureGroup() {
  if (state.group && state.group.isConnected && state.group === $("#messages").lastElementChild) return state.group;
  const g = el("div", "tools");
  const head = el("button", "tools-head");
  const chev = icon("chevRight"); chev.classList.add("chev");
  head.append(chev, el("span", "sum"));
  head.onclick = () => g.classList.toggle("open");
  g.append(head, el("div", "tools-body"));
  $("#messages").append(g);
  state.group = g;
  return g;
}
function refreshGroup(g) {
  const n = g.querySelectorAll(".row").length;
  g.querySelector(".sum").textContent = groupSummary(g);
  g.querySelector(".tools-head").classList.toggle("hidden", n < 2);
  if (n < 2) g.classList.add("open"); else if (!g.dataset.touched) g.classList.remove("open");
}
function detailFor(name, input) {
  const wrap = el("div");
  if ((name === "Edit" || name === "MultiEdit") && input) {
    const edits = input.edits || [{ old_string: input.old_string, new_string: input.new_string }];
    for (const e of edits) {
      const pre = el("pre");
      for (const l of String(e.old_string ?? "").split("\n")) pre.append(el("span", "diff-del", "- " + l));
      for (const l of String(e.new_string ?? "").split("\n")) pre.append(el("span", "diff-add", "+ " + l));
      wrap.append(pre);
    }
  } else if (name === "Write" && input) wrap.append(el("pre", null, String(input.content || "").slice(0, 8000)));
  else if ((name === "Bash" || name === "PowerShell") && input?.command) wrap.append(el("pre", null, input.command));
  else if (name === "TodoWrite" && input?.todos) wrap.append(el("pre", null, input.todos.map((t) => (t.status === "completed" ? "✓ " : t.status === "in_progress" ? "→ " : "○ ") + t.content).join("\n")));
  else if (input && Object.keys(input).length) wrap.append(el("pre", null, JSON.stringify(input, null, 2).slice(0, 8000)));
  return wrap;
}
// The app's own housekeeping: shown as the task list and question below the chat, not as steps.
const HIDDEN = /^(ToolSearch|TodoWrite|MarkChapter|AskUserQuestion)$|^mcp__ccd_turn__/;
function addToolRow(c) {
  if (c.name === "MarkChapter" && c.input?.title) { $("#messages").append(el("div", "chapter", c.input.title)); state.group = null; return; }
  if (HIDDEN.test(c.name)) return;
  const g = ensureGroup();
  const d = describe(c.name, c.input);
  const row = el("div", "row"); row.dataset.kind = d.kind;
  const line = el("button", "row-line");
  const st = el("span", "st wait"); st.append(icon("dot"));
  line.append(icon(d.ic), el("span", "verb", d.verb));
  if (d.arg) line.append(el("span", "arg", String(d.arg).split("\n")[0]));
  line.append(st);
  const detail = el("div", "row-detail"); detail.append(detailFor(c.name, c.input));
  line.onclick = () => { row.classList.toggle("open"); g.dataset.touched = "1"; };
  row.append(line, detail);
  g.querySelector(".tools-body").append(row);
  state.rows.set(c.id, row);
  g.dataset.first ??= c.id;
  refreshGroup(g);
}
function addThinking(text) {
  const g = ensureGroup();
  const row = el("div", "row"); row.dataset.kind = "thinking";
  const line = el("button", "row-line"); line.append(icon("brain"), el("span", "verb", "Thinking"));
  const detail = el("div", "row-detail"); detail.append(el("div", "thinking-text", text));
  line.onclick = () => { row.classList.toggle("open"); g.dataset.touched = "1"; };
  row.append(line, detail);
  g.querySelector(".tools-body").append(row);
  refreshGroup(g);
}
function applyToolResults(results) {
  for (const r of results || []) {
    const row = state.rows.get(r.tool_use_id);
    if (!row) continue;
    const st = row.querySelector(".st");
    st.className = "st" + (r.is_error ? " err" : "");
    st.innerHTML = ""; st.append(icon(r.is_error ? "alert" : "check"));
    if (r.text && !row.querySelector(".out")) { const pre = el("pre", "out", r.text); row.querySelector(".row-detail").append(pre); }
  }
}
function addAssistant(content) {
  for (const c of content || []) {
    if (c.type === "text" && c.text.trim()) {
      const d = el("div", "msg-ai"); d.innerHTML = md(c.text);
      $("#messages").append(d); state.group = null;
    } else if (c.type === "tool_use") addToolRow(c);
    else if (c.type === "thinking" && c.thinking) addThinking(c.thinking);
  }
  $("#empty").classList.add("hidden");
  scrollDown();
}

// ---- live streaming ----
function streamDelta(text) {
  if (!state.streamEl) { state.streamEl = el("div", "msg-ai streaming"); state.streamEl._raw = ""; $("#messages").append(state.streamEl); state.group = null; }
  state.streamEl._raw += text;
  state.streamEl.innerHTML = md(state.streamEl._raw);
  $("#empty").classList.add("hidden");
  scrollDown();
}
function endStream() { if (state.streamEl) { state.streamEl.remove(); state.streamEl = null; } }

function setStatus(s) {
  state.status = s;
  const busy = BUSY.includes(s);
  $("#working").classList.toggle("hidden", !busy && !state.elsewhere);
  $("#workingText").textContent = s === "waiting" ? "Waiting for you" : busy ? "Working…" : state.elsewhere === "question" ? "Waiting for you on your PC" : state.elsewhere === "terminal" ? "Working in a terminal on your PC…" : "Working on your PC…";
  const btn = $("#sendBtn");
  btn.classList.toggle("stop", busy && !$("#input").value.trim());
  btn.innerHTML = ""; btn.append(icon(busy && !$("#input").value.trim() ? "stop" : "arrowUp"));
}

// ---- permissions & questions ----
function addPermission(p) {
  if (document.getElementById("perm-" + p.id)) return;
  const card = el("div", "card"); card.id = "perm-" + p.id;
  const title = el("div", "card-title");
  if (p.question) {
    title.append(icon("alert"), el("span", null, "Claude has a question"));
    card.append(title);
    const answers = {};
    for (const q of p.input.questions || []) {
      const qd = el("div", "q");
      const qt = el("div", "q-text", q.question); qt.dir = "auto"; qd.append(qt);
      const chosen = new Set();
      for (const o of q.options || []) {
        const b = el("button", "opt"); b.dir = "auto"; b.append(document.createTextNode(o.label));
        if (o.description) b.append(el("small", null, o.description));
        b.onclick = () => {
          if (q.multiSelect) { chosen.has(o.label) ? chosen.delete(o.label) : chosen.add(o.label); b.classList.toggle("sel"); }
          else { chosen.clear(); chosen.add(o.label); qd.querySelectorAll(".opt").forEach((x) => x.classList.remove("sel")); b.classList.add("sel"); }
          answers[q.question] = [...chosen].join(", ");
        };
        qd.append(b);
      }
      const other = el("input"); other.type = "text"; other.placeholder = "Something else…"; other.dir = "auto";
      other.oninput = () => { answers[q.question] = other.value; qd.querySelectorAll(".opt").forEach((x) => x.classList.remove("sel")); chosen.clear(); };
      qd.append(other); card.append(qd);
    }
    const acts = el("div", "card-actions");
    const ok = el("button", "btn primary", "Submit"); ok.onclick = () => decide(p.id, "allow", answers);
    const no = el("button", "btn", "Skip"); no.onclick = () => decide(p.id, "deny");
    acts.append(ok, no); card.append(acts);
  } else {
    const d = describe(p.toolName, p.input);
    const arg = d.arg ? " " + String(d.arg).split("\n")[0] : "";
    const ask = {
      command: "run this command", read: "read" + arg, edit: (p.toolName === "Write" ? "create" : "edit") + arg,
      search: "search" + arg, web: (p.toolName === "WebSearch" ? "search the web for" : "fetch") + arg,
      agent: "start an agent", other: "use " + d.verb,
    }[d.kind];
    title.append(icon(d.ic), el("span", null, `Allow Claude to ${ask}?`));
    card.append(title);
    if (p.decisionReason) card.append(el("div", "card-reason", p.decisionReason));
    card.append(detailFor(p.toolName, p.input));
    const acts = el("div", "card-actions");
    const mk = (label, cls, decision) => { const b = el("button", "btn " + cls, label); b.onclick = () => decide(p.id, decision); return b; };
    acts.append(mk("Allow once", "primary", "allow"));
    if (p.canAlways) acts.append(mk("Always allow", "", "always"));
    acts.append(mk("Deny", "danger", "deny"));
    card.append(acts);
  }
  $("#messages").append(card);
  state.group = null;
  if (navigator.vibrate) navigator.vibrate(60);
  scrollDown(true);
}
function decide(id, decision, answers) { wsSend({ t: "decide", key: state.cur.key, id, decision, answers }); }
function permissionDone(id, decision) {
  const c = document.getElementById("perm-" + id);
  if (!c) return;
  c.classList.add("done");
  const t = c.querySelector(".card-title span:last-child");
  if (t && decision) t.textContent = (decision === "deny" ? "Denied: " : "Allowed: ") + t.textContent.replace(/^Allow Claude to /, "").replace(/\?$/, "");
}

// ---------------- websocket ----------------
let wsRetry = 0;
const outbox = [];
function connectWs() {
  if (!unlockKey) return;
  const ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws?u=" + encodeURIComponent(unlockKey));
  state.ws = ws;
  ws.onopen = () => {
    wsRetry = 0;
    while (outbox.length) ws.send(JSON.stringify(outbox.shift()));
    sendViewing();
    if (state.cur) { wsSend({ t: "watch", key: state.cur.key }); syncHistory().catch(() => {}); }
  };
  ws.onclose = () => {
    state.ws = null;
    setTimeout(async () => { try { await api("/api/me"); connectWs(); } catch {} }, Math.min(800 * 2 ** wsRetry++, 10000));
  };
  ws.onmessage = (e) => onWs(JSON.parse(e.data));
}
function wsSend(o) {
  if (state.ws?.readyState === 1) state.ws.send(JSON.stringify(o));
  else if (o.t !== "watch") outbox.push(o);
}
let hiddenAt = 0;
const LOCK_AFTER_MS = 2 * 60 * 1000;
document.addEventListener("visibilitychange", () => {
  sendViewing();
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (unlockKey && hiddenAt && Date.now() - hiddenAt > LOCK_AFTER_MS) { lockApp(); return; }
  if (state.cur) syncHistory().catch(() => {});
});

const isCur = (m) => { const c = state.cur; return c && (m.key === c.key || (m.sessionId && m.sessionId === c.sessionId)); };

function onWs(msg) {
  if (msg.t === "sidebar_changed") { loadSessionsSoon(); return; }
  if (msg.t === "session_changed") {
    loadSessionsSoon();
    if (state.cur?.sessionId === msg.sessionId && !BUSY.includes(state.status)) syncHistory().catch(() => {});
    return;
  }
  if (msg.t === "session_started") {
    loadSessionsSoon();
    if (state.cur && msg.key === state.cur.key) {
      // Use the real session id from now on, so a later reply resumes this session even if its process has ended.
      state.cur.key = state.cur.sessionId = msg.sessionId; state.cur.isNew = false; updateHeader(); sendViewing();
      localStorage.setItem("cr_last", JSON.stringify({ sessionId: msg.sessionId, cwd: state.cur.cwd, title: state.cur.title }));
    }
    return;
  }
  if (msg.t === "snapshot") {
    if (!state.cur || msg.key !== state.cur.key || !msg.run) return;
    const r = msg.run;
    setStatus(r.status);
    if (r.partial && !state.streamEl) streamDelta(r.partial);
    for (const p of r.pending) addPermission(p);
    return;
  }
  if (msg.t === "error") { if (!msg.key || isCur(msg)) { if (msg.text && !input.value) { input.value = msg.text; autosize(); } note(msg.message, true); setStatus("idle"); } return; }
  if (msg.t !== "event") return;
  const ev = msg.ev;
  if (ev.type === "status") {
    const s = state.sessions.find((x) => x.id === msg.sessionId);
    if (s) { s.live = ev.status === "closed" ? null : ev.status; renderSessions(); }
  }
  if (!isCur(msg)) return;
  switch (ev.type) {
    case "status": setStatus(ev.status); break;
    case "user": addUser(ev.content); break;
    case "delta": streamDelta(ev.text); break;
    case "assistant": if (!ev.sub) { endStream(); addAssistant(ev.content); } break;
    case "tool_results": if (!ev.sub) applyToolResults(ev.results); break;
    case "permission": addPermission(ev); break;
    case "permission_done": permissionDone(ev.id, ev.decision); break;
    case "result":
      endStream();
      if (ev.isError && ev.text) note(ev.text, true);
      // Redraw from the saved transcript so the view matches the desktop app exactly.
      setTimeout(() => syncHistory(true).catch(() => {}), 400);
      break;
    case "note": if (ev.text) note(ev.text); break;
    case "error": note(ev.message, true); break;
  }
}

// ---------------- composer ----------------
const input = $("#input");
function autosize() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, window.innerHeight * 0.38) + "px"; setStatus(state.status); }
input.addEventListener("input", autosize);
input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer:fine)").matches) { e.preventDefault(); sendMsg(); } });

function sendMsg() {
  const c = state.cur;
  const text = input.value.trim();
  if (BUSY.includes(state.status) && !text && !state.images.length) { wsSend({ t: "interrupt", key: c.key }); return; }
  if (!text && !state.images.length) return;
  if (!c.cwd) { openPicker(); return; }
  stopMic();
  wsSend({ t: "send", key: c.key, isNew: !!c.isNew, cwd: c.cwd, text, images: state.images.map(({ media_type, data }) => ({ media_type, data })), mode: $("#modeSel").value, model: $("#modelSel").value });
  if (c.isNew && text) { c.title = text.slice(0, 60); }
  input.value = ""; state.images = []; renderAttachments(); autosize();
  $("#tail").innerHTML = "";
  setStatus("running");
}
$("#sendBtn").onclick = sendMsg;

const modeNames = { auto: "Auto", default: "Ask first", acceptEdits: "Accept edits", plan: "Plan" };
function syncChips() {
  $("#modeLabel").textContent = modeNames[$("#modeSel").value] || $("#modeSel").value;
  $("#modelLabel").textContent = $("#modelSel").selectedOptions[0]?.textContent || "Default";
}
$("#modeSel").value = localStorage.getItem("cr_mode") || "auto";
$("#modelSel").value = localStorage.getItem("cr_model") || "";
syncChips();
$("#modeSel").onchange = () => { localStorage.setItem("cr_mode", $("#modeSel").value); syncChips(); if (state.cur) wsSend({ t: "mode", key: state.cur.key, mode: $("#modeSel").value }); };
$("#modelSel").onchange = () => { localStorage.setItem("cr_model", $("#modelSel").value); syncChips(); if (state.cur) wsSend({ t: "model", key: state.cur.key, model: $("#modelSel").value }); };

// images
$("#imgBtn").onclick = () => $("#imgInput").click();
$("#imgInput").onchange = async (e) => {
  for (const f of [...e.target.files].slice(0, 6 - state.images.length)) state.images.push(await shrink(f));
  e.target.value = ""; renderAttachments(); setStatus(state.status);
};
function shrink(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1568 / Math.max(img.width, img.height));
      const cv = document.createElement("canvas"); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      const url = cv.toDataURL("image/jpeg", 0.85);
      URL.revokeObjectURL(img.src);
      resolve({ media_type: "image/jpeg", data: url.split(",")[1], url });
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
function renderAttachments() {
  const a = $("#attachments"); a.innerHTML = "";
  state.images.forEach((im, i) => {
    const t = el("div", "thumb"); const img = el("img"); img.src = im.url;
    const x = el("button"); x.append(icon("x")); x.onclick = () => { state.images.splice(i, 1); renderAttachments(); };
    t.append(img, x); a.append(t);
  });
}

// voice typing (browser speech recognition; needs https)
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, recBase = "";
let lang = localStorage.getItem("cr_lang") || "ar-EG";
const setLangBtn = () => ($("#langBtn").textContent = lang === "ar-EG" ? "ع" : "EN");
setLangBtn();
$("#langBtn").onclick = () => { lang = lang === "ar-EG" ? "en-US" : "ar-EG"; localStorage.setItem("cr_lang", lang); setLangBtn(); if (rec) { stopMic(); startMic(); } };
function startMic() {
  if (!SR) { alert(location.protocol !== "https:" ? "Voice needs the https link." : "This browser has no speech recognition. Use Chrome."); return; }
  rec = new SR(); rec.lang = lang; rec.continuous = true; rec.interimResults = true;
  recBase = input.value ? input.value.replace(/\s*$/, " ") : "";
  rec.onresult = (e) => {
    let fin = "", interim = "";
    for (let i = 0; i < e.results.length; i++) (e.results[i].isFinal ? (fin += e.results[i][0].transcript) : (interim += e.results[i][0].transcript));
    input.value = recBase + fin + interim; autosize();
  };
  rec.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") note("Voice: " + e.error, true); };
  rec.onend = () => { $("#micBtn").classList.remove("rec"); rec = null; };
  rec.start();
  $("#micBtn").classList.add("rec");
}
function stopMic() { if (rec) { rec.stop(); rec = null; $("#micBtn").classList.remove("rec"); } }
$("#micBtn").onclick = () => (rec ? stopMic() : startMic());

// rename by tapping the title
$("#chatTitle").onclick = async () => {
  const c = state.cur; if (!c?.sessionId) return;
  if (c.fromApp) { alert("This title comes from the Claude app. Rename it there and it changes here too."); return; }
  const t = prompt("Rename session", c.title); if (!t) return;
  await api(`/api/sessions/${c.sessionId}/rename`, { title: t });
  c.title = t; updateHeader(); loadSessionsSoon();
};

// ---------------- settings ----------------
$("#settingsBtn").onclick = async () => {
  openDrawer(false);
  const me = await api("/api/me");
  $("#hideScratch").checked = me.hideScratch;
  $("#refreshAppRow").classList.toggle("hidden", me.refreshApp == null);
  $("#refreshApp").checked = !!me.refreshApp;
  $("#settingsMsg").textContent = "";
  renderSecurity(me);
  renderPush();
  $("#settings").classList.remove("hidden");
};
$("#settingsClose").onclick = () => $("#settings").classList.add("hidden");
$("#refreshApp").onchange = () => api("/api/settings", { refreshApp: $("#refreshApp").checked });
$("#hideScratch").onchange = async () => { await api("/api/settings", { hideScratch: $("#hideScratch").checked }); loadSessions(); };
$("#savePw").onclick = async () => {
  try {
    await api("/api/settings", { currentPassword: $("#curPw").value, newPassword: $("#newPw").value });
    $("#settingsMsg").textContent = "Password changed. Other devices were signed out.";
    $("#curPw").value = $("#newPw").value = "";
  } catch (e) { $("#settingsMsg").textContent = e.message; }
};
$("#logoutBtn").onclick = async () => { await api("/api/logout", {}); location.reload(); };

// ---------------- notifications ----------------
const canPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIos = /iPhone|iPad/.test(navigator.userAgent);
// serviceWorker.ready never settles if registration failed, so register here, where a failure is reported.
async function pushReg() { await navigator.serviceWorker.register("/sw.js"); return navigator.serviceWorker.ready; }
async function currentSub() { return canPush() && Notification.permission === "granted" ? (await pushReg()).pushManager.getSubscription() : null; }
async function renderPush() {
  const sub = await currentSub().catch(() => null);
  $("#pushStatus").textContent = sub ? "On for this phone"
    : !canPush() ? (isIos ? "Add Wasla to your Home Screen, then open it from there" : "Not supported in this browser")
    : Notification.permission === "denied" ? "Blocked. Allow Wasla in your phone's notification settings" : "Off";
  $("#pushOn").classList.toggle("hidden", !!sub || !canPush());
  $("#pushOff").classList.toggle("hidden", !sub);
  $("#pushTest").classList.toggle("hidden", !sub);
}
$("#pushOn").onclick = async () => {
  try {
    // Asked first: iPhone only shows the question directly after a tap.
    if ((await Notification.requestPermission()) !== "granted") throw new Error("Notifications were not allowed.");
    const reg = await pushReg();
    const { key } = await api("/api/push/key");
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: new Uint8Array(toBuf(key)) });
    await api("/api/push/subscribe", sub.toJSON());
    $("#settingsMsg").textContent = "Notifications are on. Tap Test to try one.";
  } catch (e) { $("#settingsMsg").textContent = e.message; }
  renderPush();
};
$("#pushOff").onclick = async () => {
  try {
    const sub = await currentSub();
    if (sub) { await api("/api/push/unsubscribe", { endpoint: sub.endpoint }); await sub.unsubscribe(); }
    $("#settingsMsg").textContent = "Notifications are off.";
  } catch (e) { $("#settingsMsg").textContent = e.message; }
  renderPush();
};
$("#pushTest").onclick = async () => {
  try { await api("/api/push/test", {}); $("#settingsMsg").textContent = "Test sent."; } catch (e) { $("#settingsMsg").textContent = e.message; }
};
// Keep the server's copy current: the phone can renew its subscription by itself.
async function refreshPush() { const sub = await currentSub(); if (sub) await api("/api/push/subscribe", sub.toJSON()); }
// Tell the server which chat is on screen, so it doesn't notify about that one.
function sendViewing() { if (state.ws?.readyState === 1) wsSend({ t: "viewing", id: document.hidden ? null : state.cur?.sessionId || null }); }

// The chat to open after a tap on a notification.
let pendingOpen = new URLSearchParams(location.search).get("open");
if (pendingOpen) history.replaceState(null, "", "/");
function openPending() {
  const s = pendingOpen && state.sessions.find((x) => x.id === pendingOpen);
  pendingOpen = null;
  if (!s) return false;
  openDrawer(false); $("#settings").classList.add("hidden"); $("#picker").classList.add("hidden");
  openSession({ key: s.id, sessionId: s.id, cwd: s.cwd, title: s.title, branch: s.branch, fromApp: s.fromApp });
  return true;
}
navigator.serviceWorker?.addEventListener("message", async (e) => {
  if (!e.data?.open) return;
  pendingOpen = e.data.open;
  if (unlockKey) { await loadSessions(); if (unlockKey) openPending(); } // if locked, it opens after unlocking
});

// ---------------- fingerprint (passkeys) & PIN ----------------
const toBuf = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)).buffer;
const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const canPasskey = () => !!window.PublicKeyCredential && window.isSecureContext;

async function setupFingerprint() {
  if (!canPasskey()) throw new Error("Fingerprint needs the https link on your phone.");
  const o = await api("/api/passkey/register-options", {});
  const cred = await navigator.credentials.create({ publicKey: {
    ...o, challenge: toBuf(o.challenge), user: { ...o.user, id: toBuf(o.user.id) },
    excludeCredentials: o.excludeCredentials.map((id) => ({ type: "public-key", id: toBuf(id) })),
  } });
  const r = cred.response;
  const pub = r.getPublicKey?.();
  if (!pub) throw new Error("This browser can't set up fingerprint sign-in. Use Chrome.");
  await api("/api/passkey/register", {
    id: cred.id, clientDataJSON: toB64(r.clientDataJSON), authenticatorData: toB64(r.getAuthenticatorData()),
    publicKey: toB64(pub), publicKeyAlgorithm: r.getPublicKeyAlgorithm?.(),
  });
}
async function unlockWithFingerprint() {
  $("#loginErr").textContent = "";
  try {
    const o = await api("/api/passkey/login-options", {});
    const cred = await navigator.credentials.get({ publicKey: {
      challenge: toBuf(o.challenge), rpId: o.rpId, userVerification: "required", timeout: 60000,
      allowCredentials: o.allowCredentials.map((id) => ({ type: "public-key", id: toBuf(id) })),
    } });
    const r = cred.response;
    await api("/api/passkey/login", { id: cred.id, clientDataJSON: toB64(r.clientDataJSON), authenticatorData: toB64(r.authenticatorData), signature: toB64(r.signature) });
    boot();
  } catch (err) {
    $("#loginErr").textContent = err.name === "NotAllowedError" ? "Cancelled. Tap to try again." : err.message;
  }
}
$("#fpBtn").onclick = unlockWithFingerprint;

// Show the quickest way in: fingerprint, then PIN, then password.
let loginMethods = { passkey: false, pin: false };
function setLoginMode(mode) {
  $("#fpBtn").classList.toggle("hidden", mode !== "fp");
  $("#pinForm").classList.toggle("hidden", mode !== "fp" && mode !== "pin" || !loginMethods.pin);
  $("#loginForm").classList.toggle("hidden", mode !== "password");
  $("#otherWay").classList.toggle("hidden", mode === "password");
  if (mode === "pin") setTimeout(() => $("#pin").focus(), 50);
}
$("#otherWay").onclick = () => setLoginMode("password");
async function showLoginScreen() {
  showLogin();
  try { loginMethods = await api("/api/login-methods"); } catch {}
  $("#loginErr").textContent = "";
  $("#lockHint").textContent = loginMethods.device
    ? (loginMethods.passkey || loginMethods.pin ? "Locked. Unlock to continue." : "Locked. Set up a PIN or fingerprint in Settings for quicker unlock.")
    : "Your private line to Claude Code.";
  const fp = loginMethods.passkey && canPasskey();
  setLoginMode(fp ? "fp" : loginMethods.pin ? "pin" : "password");
  if (fp) unlockWithFingerprint();
}

// Unlock as soon as the last digit is typed, no Enter needed.
$("#pin").addEventListener("input", () => {
  const v = $("#pin").value.replace(/\D/g, "");
  $("#pin").value = v;
  if (loginMethods.pinLength && v.length === loginMethods.pinLength) $("#pinForm").requestSubmit();
});
let pinBusy = false;
$("#pinForm").onsubmit = async (e) => {
  e.preventDefault();
  $("#loginErr").textContent = "";
  if (pinBusy) return;
  pinBusy = true;
  try { await api("/api/login", { pin: $("#pin").value }); $("#pin").value = ""; boot(); }
  catch (err) { $("#loginErr").textContent = err.message; $("#pin").value = ""; if (navigator.vibrate) navigator.vibrate([40, 60, 40]); }
  finally { pinBusy = false; }
};

// settings: fingerprint & PIN
function renderSecurity(me) {
  $("#fpStatus").textContent = me.passkeys ? "On for this phone" : canPasskey() ? "Not set up" : "Open the https link on your phone";
  $("#fpSetup").classList.toggle("hidden", !!me.passkeys);
  $("#fpSetup").disabled = !canPasskey();
  $("#fpRemove").classList.toggle("hidden", !me.passkeys);
  $("#removePin").classList.toggle("hidden", !me.pin);
  $("#newPin").placeholder = me.pin ? "New PIN (6–10 digits)" : "6–10 digits";
}
$("#fpSetup").onclick = async () => {
  try { await setupFingerprint(); $("#settingsMsg").textContent = "Fingerprint is on. Next time just touch the sensor."; }
  catch (e) { $("#settingsMsg").textContent = e.name === "NotAllowedError" ? "Cancelled." : e.message; }
  renderSecurity(await api("/api/me"));
};
$("#fpRemove").onclick = async () => { await api("/api/passkey/remove", {}); renderSecurity(await api("/api/me")); $("#settingsMsg").textContent = "Fingerprint sign-in removed."; };
$("#savePin").onclick = async () => {
  try { await api("/api/pin", { pin: $("#newPin").value }); $("#newPin").value = ""; $("#settingsMsg").textContent = "PIN saved."; }
  catch (e) { $("#settingsMsg").textContent = e.message; }
  renderSecurity(await api("/api/me"));
};
$("#removePin").onclick = async () => { await api("/api/pin", { pin: null }); renderSecurity(await api("/api/me")); $("#settingsMsg").textContent = "PIN removed."; };

// ---------------- sign in & start ----------------
$("#loginForm").onsubmit = async (e) => {
  e.preventDefault();
  $("#loginErr").textContent = "";
  try { await api("/api/login", { password: $("#pw").value }); $("#pw").value = ""; boot(); }
  catch (err) { $("#loginErr").textContent = err.message; }
};

async function boot() {
  try { await api("/api/me"); } catch { showLoginScreen(); return; }
  showApp();
  wsRetry = 0;
  if (!state.ws) connectWs();
  await loadSessions();
  refreshPush().catch(() => {});
  if (openPending()) return;
  // Reopen the last session, like the Claude app does.
  let last = null; try { last = JSON.parse(localStorage.getItem("cr_last")); } catch {}
  const s = last?.sessionId && state.sessions.find((x) => x.id === last.sessionId);
  if (s) openSession({ key: s.id, sessionId: s.id, cwd: s.cwd, title: s.title, branch: s.branch, fromApp: s.fromApp });
  else newSession();
}
boot();
