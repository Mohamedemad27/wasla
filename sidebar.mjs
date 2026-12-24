// Mirrors the Claude desktop app's Code sidebar: same sections, projects, order, titles and chats.
// Only reads the app's own files, never writes them. If they are missing or their format changes,
// readSidebar() returns null and Wasla falls back to listing every session by folder.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
const mtime = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
const list = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };
const isSessionFile = (n) => /^local_[0-9a-f-]+\.json$/.test(n);

// The app's data folder: CR_CLAUDE_APP, or the most recently used of the known places.
export function findAppDir() {
  if (process.env.CR_CLAUDE_APP) return process.env.CR_CLAUDE_APP;
  const home = os.homedir(), found = [];
  if (process.platform === "win32") {
    const store = path.join(process.env.LOCALAPPDATA || path.join(home, "AppData", "Local"), "Claude-Data");
    for (const d of list(store)) if (d.isDirectory()) found.push(path.join(store, d.name));
    found.push(path.join(process.env.APPDATA || path.join(home, "AppData", "Roaming"), "Claude"));
  } else if (process.platform === "darwin") found.push(path.join(home, "Library", "Application Support", "Claude"));
  else found.push(path.join(process.env.XDG_CONFIG_HOME || path.join(home, ".config"), "Claude"));
  return found.filter((d) => fs.existsSync(path.join(d, "claude-code-sessions")))
    .sort((a, b) => mtime(path.join(b, "claude_desktop_config.json")) - mtime(path.join(a, "claude_desktop_config.json")))[0] || null;
}

// Sessions are kept per account and organization; use the one with the latest activity.
function currentAccount(appDir) {
  const base = path.join(appDir, "claude-code-sessions");
  let best = null;
  for (const a of list(base)) for (const o of a.isDirectory() ? list(path.join(base, a.name)) : []) {
    if (!o.isDirectory()) continue;
    const dir = path.join(base, a.name, o.name);
    const last = Math.max(0, ...list(dir).filter((f) => isSessionFile(f.name)).map((f) => mtime(path.join(dir, f.name))));
    if (last && (!best || last > best.last)) best = { dir, last, account: a.name, key: `${a.name}/${o.name}` };
  }
  return best;
}

const parsed = new Map(); // file -> {stamp, data}, so unchanged files are not parsed again
function readSession(file) {
  let st; try { st = fs.statSync(file); } catch { return null; }
  const stamp = `${st.mtimeMs}:${st.size}`, hit = parsed.get(file);
  if (hit?.stamp === stamp) return hit.data;
  const j = readJson(file);
  if (!j) return hit?.data || null; // caught mid-write: keep the last good copy
  const data = {
    appId: j.sessionId, id: j.cliSessionId, title: j.title || "(untitled)", cwd: j.cwd || "", root: j.originCwd || j.cwd || "",
    archived: !!j.isArchived, pinned: !!j.isStarred, created: j.createdAt || 0, last: j.lastActivityAt || j.createdAt || 0,
    parent: j.spawnedFrom?.sessionId || null, sideChat: !!j.spawnedFrom?.btw, working: !!j.turnOpenAt, branch: j.branch,
    prior: (j.priorCliSessionIds || []).filter((id) => /^[0-9a-f-]{36}$/.test(id)).sort((a, b) => (j.priorCliSessionLeftAt?.[a] || 0) - (j.priorCliSessionLeftAt?.[b] || 0)),
  };
  parsed.set(file, { stamp, data });
  return data;
}

// The app names a project by its GitHub repository ("owner/repo", lower case), or by its folder if it has none.
function projectKey(root) {
  try {
    const cfg = fs.readFileSync(path.join(root, ".git", "config"), "utf8");
    const url = cfg.match(/\[remote "origin"\][^[]*?\burl\s*=\s*(\S+)/)?.[1];
    const m = url?.match(/[/:]([^/:]+)\/([^/]+?)(?:\.git)?\/?$/);
    if (m) return `${m[1]}/${m[2]}`.toLowerCase();
  } catch {}
  return root.toLowerCase();
}
const NO_FOLDER = "\0none";
const isScratch = (p) => !p || /[\\/]scratch-workspaces[\\/]/i.test(p);

export function readSidebar(appDir) {
  const acct = appDir && currentAccount(appDir);
  if (!acct) return null;
  const prefs = readJson(path.join(appDir, "claude_desktop_config.json"))?.preferences?.epitaxyPrefs || {};
  const saved = prefs["dframe-code-sections"]?.[acct.key]?.sections;
  const sections = Array.isArray(saved) ? [...saved].sort((a, b) => a.order - b.order)
    : [{ id: "pinned", kind: "pinned" }, { id: "sessions", kind: "sessions", groupBy: "folder" }];

  const all = list(acct.dir).filter((f) => isSessionFile(f.name)).map((f) => readSession(path.join(acct.dir, f.name))).filter((s) => s?.id);
  const visible = all.filter((s) => !s.archived && !s.sideChat);
  const byApp = new Map(visible.map((s) => [s.appId, s]));
  const children = new Map(), tops = [];
  for (const s of visible) {
    if (s.parent && s.parent !== s.appId && byApp.has(s.parent) && !s.pinned) children.set(s.parent, [...(children.get(s.parent) || []), s]);
    else tops.push(s);
  }
  const sorter = (sec) => {
    const by = sec.sortBy === "created" ? (s) => s.created : sec.sortBy === "name" || sec.sortBy === "title" ? null : (s) => s.last;
    return (a, b) => (by ? by(b) - by(a) : a.title.localeCompare(b.title)) * (sec.ascending ? -1 : 1);
  };
  const rows = (items, sec) => {
    const out = [], seen = new Set();
    const add = (s, depth) => {
      if (seen.has(s.appId)) return;
      seen.add(s.appId); out.push({ id: s.id, depth });
      for (const c of (children.get(s.appId) || []).sort(sorter(sec))) add(c, depth + 1);
    };
    for (const s of [...items].sort(sorter(sec))) add(s, 0);
    return out;
  };

  const memberOf = new Map();
  for (const sec of sections) for (const m of sec.kind === "manual" && Array.isArray(sec.members) ? sec.members : []) memberOf.set(typeof m === "string" ? m : m?.id || m?.sessionId, sec.id);
  const sectionOf = (s) => (s.pinned ? "pinned" : memberOf.get(s.appId) || "sessions");

  const layout = [];
  for (const sec of sections) {
    const items = tops.filter((s) => sectionOf(s) === sec.id);
    if (sec.kind === "routines" || sec.shown === false || !items.length) continue;
    const name = sec.name || (sec.kind === "pinned" ? "Pinned" : sec.groupBy === "folder" ? "Projects" : "Recents");
    if (sec.groupBy !== "folder") { layout.push({ id: sec.id, name, rows: rows(items, sec) }); continue; }
    const groups = new Map();
    for (const s of items) {
      const key = isScratch(s.root) ? NO_FOLDER : projectKey(s.root);
      if (!groups.has(key)) groups.set(key, { key, name: key === NO_FOLDER ? "No folder" : path.basename(s.root) || s.root, last: 0, items: [] });
      const g = groups.get(key); g.items.push(s); g.last = Math.max(g.last, s.last);
    }
    const order = (prefs[`code-projects-order.${acct.account}`] || []).map((k) => String(k).toLowerCase());
    const pos = (g) => { const i = order.indexOf(g.key); return i < 0 ? Infinity : i; };
    const projects = [...groups.values()].sort((a, b) => (pos(a) === pos(b) ? b.last - a.last : pos(a) - pos(b)));
    layout.push({ id: sec.id, name, projects: projects.map((g) => ({ key: g.key === NO_FOLDER ? "none" : g.key, name: g.name, rows: rows(g.items, sec) })) });
  }
  return { layout, sessions: visible, known: new Set(all.map((s) => s.id)) };
}

// Calls onChange when the app adds, renames, archives, pins or reorders something.
export function watchSidebar(appDir, onChange) {
  let timer;
  const ping = () => { if (!timer) timer = setTimeout(() => { timer = null; onChange(); }, 500); };
  const watch = (target, opts, test) => {
    try { fs.watch(target, opts, (_e, f) => { if (f && test(path.basename(String(f)))) ping(); }).on("error", () => {}); } catch {}
  };
  watch(path.join(appDir, "claude-code-sessions"), { recursive: true }, (n) => n.startsWith("local_"));
  watch(appDir, {}, (n) => n.startsWith("claude_desktop_config.json"));
}
