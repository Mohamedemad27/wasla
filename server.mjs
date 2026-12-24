// Wasla: a private, single-user web app that drives Claude Code on this PC.
// Binds to 127.0.0.1 only; reach it from the phone through `tailscale serve` (https, tailnet only).
import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import {
  query,
  listSessions,
  renameSession,
  getSessionInfo,
} from "@anthropic-ai/claude-agent-sdk";
import { findAppDir, readSidebar, watchSidebar } from "./sidebar.mjs";
import { createPush } from "./push.mjs";
import { refreshApp, cancelRefresh, caughtUp, canRefresh } from "./refresh.mjs";
import { openQuestion, readImage, readTranscript, transcriptFile } from "./transcript.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, "public");
const DATA = process.env.CR_DATA || path.join(ROOT, "data");
const CONFIG_FILE = path.join(DATA, "config.json");
const TOKENS_FILE = path.join(DATA, "tokens.json");
const PORT = Number(process.env.CR_PORT || 8787);
const HOST = process.env.CR_HOST || "127.0.0.1";
const IDLE_CLOSE_MS = 30 * 60 * 1000;

fs.mkdirSync(DATA, { recursive: true });

// ---------- config & password ----------
function hashPassword(pw, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(pw, salt, 64).toString("hex");
  return { salt, hash };
}
function checkPassword(pw, { salt, hash }) {
  const h = crypto.scryptSync(pw, salt, 64);
  return crypto.timingSafeEqual(h, Buffer.from(hash, "hex"));
}
function loadConfig() {
  if (fs.existsSync(CONFIG_FILE)) return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  // First run: generate a password and write it where only the owner of this PC can read it.
  const pw = crypto.randomBytes(9).toString("base64url");
  const cfg = { password: hashPassword(pw), hideScratch: true };
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2));
  fs.writeFileSync(
    path.join(process.env.CR_DATA ? DATA : ROOT, "PASSWORD.txt"),
    `Wasla password: ${pw}\r\nChange it from the app (Settings). Delete this file once you have saved it.\r\n`
  );
  console.log("First run: password written to PASSWORD.txt");
  return cfg;
}
let config = loadConfig();
const saveConfig = () => fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));

let tokens = new Map(); // token -> expiry ms
try {
  tokens = new Map(Object.entries(JSON.parse(fs.readFileSync(TOKENS_FILE, "utf8"))));
} catch {}
const saveTokens = () => fs.writeFileSync(TOKENS_FILE, JSON.stringify(Object.fromEntries(tokens)));
const TOKEN_TTL = 30 * 24 * 3600 * 1000;

const push = createPush(DATA, (device) => (tokens.get(device) || 0) >= Date.now());

function getCookie(req, name) {
  const c = req.headers.cookie || "";
  for (const part of c.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) { try { return decodeURIComponent(v.join("=")); } catch { return null; } }
  }
  return null;
}
function hasDevice(req) {
  const t = getCookie(req, "cr_token");
  if (!t) return false;
  const exp = tokens.get(t);
  return !!exp && exp >= Date.now();
}
// A signed-in device must also be unlocked (PIN, fingerprint or password) each time the app
// opens. The unlock key lives only in the page's memory, so closing or reloading the app locks it.
const unlocks = new Map(); // unlock key -> {device token, last used}
const UNLOCK_IDLE = 30 * 60 * 1000;
function newUnlock(deviceToken) {
  const u = crypto.randomBytes(24).toString("hex");
  unlocks.set(u, { device: deviceToken, last: Date.now() });
  return u;
}
// null for request targets that are not a valid URL (such as "//"), which would otherwise crash the server.
const urlOf = (req) => { try { return new URL(req.url, "http://x"); } catch { return null; } };
function unlockKeyOf(req) {
  return req.headers["x-unlock"] || urlOf(req)?.searchParams.get("u");
}
function isAuthed(req) {
  if (!hasDevice(req)) return false;
  const u = unlocks.get(unlockKeyOf(req));
  if (!u || u.device !== getCookie(req, "cr_token") || Date.now() - u.last > UNLOCK_IDLE) return false;
  u.last = Date.now();
  return true;
}
setInterval(() => { for (const [k, v] of unlocks) if (Date.now() - v.last > UNLOCK_IDLE) unlocks.delete(k); }, 60000).unref();
const loginAttempts = new Map(); // ip -> {count, until}
function rateLimited(ip) {
  const a = loginAttempts.get(ip);
  return a && a.until > Date.now() && a.count >= 5;
}
function noteFailure(ip) {
  const a = loginAttempts.get(ip) || { count: 0, until: 0 };
  if (a.until < Date.now()) { a.count = 0; }
  a.count++;
  a.until = Date.now() + 10 * 60 * 1000;
  loginAttempts.set(ip, a);
}

// ---------- environment for Claude Code ----------
// Drop variables inherited from a Claude app session so the CLI uses its own sign-in.
function cleanEnv() {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (k === "CLAUDECODE" || k.startsWith("CLAUDE_CODE_") || k.startsWith("CLAUDE_AGENT_SDK")) continue;
    if (k === "ANTHROPIC_API_KEY" && !v) continue;
    env[k] = v;
  }
  return env;
}

// ---------- live runs ----------
// One live Claude Code process per session, kept open between turns (streaming input mode).
class AsyncQueue {
  constructor() { this.items = []; this.waiters = []; this.closed = false; }
  push(x) { const w = this.waiters.shift(); if (w) w({ value: x, done: false }); else this.items.push(x); }
  close() { this.closed = true; for (const w of this.waiters) w({ value: undefined, done: true }); this.waiters = []; }
  [Symbol.asyncIterator]() {
    return {
      next: () => {
        if (this.items.length) return Promise.resolve({ value: this.items.shift(), done: false });
        if (this.closed) return Promise.resolve({ value: undefined, done: true });
        return new Promise((r) => this.waiters.push(r));
      },
    };
  }
}

const runs = new Map(); // key (sessionId or temp id) -> Run
const clients = new Set();

function broadcast(obj) {
  const s = JSON.stringify(obj);
  for (const ws of clients) if (ws.readyState === 1) ws.send(s);
}

class Run {
  constructor({ key, sessionId, cwd, model, mode }) {
    this.key = key;
    this.sessionId = sessionId || null;
    this.cwd = cwd;
    this.model = model || undefined;
    this.mode = mode || "auto";
    this.status = "starting";
    this.pending = new Map(); // requestId -> {resolve, payload}
    this.partial = ""; // streaming text of the current assistant block
    this.inbox = new AsyncQueue();
    this.lastActive = Date.now();
    this.start();
  }
  emit(ev) {
    if (this.replaced) return;
    broadcast({ t: "event", key: this.key, sessionId: this.sessionId, ev });
  }
  setStatus(s) {
    this.status = s;
    this.emit({ type: "status", status: s });
  }
  start() {
    const options = {
      cwd: this.cwd,
      env: cleanEnv(),
      includePartialMessages: true,
      permissionMode: this.mode,
      settingSources: ["user", "project", "local"],
      systemPrompt: { type: "preset", preset: "claude_code" },
      canUseTool: (toolName, input, opts) => this.askPermission(toolName, input, opts),
    };
    if (this.sessionId) options.resume = this.sessionId;
    if (this.model) options.model = this.model;
    this.q = query({ prompt: this.inbox, options });
    this.loop();
  }
  async loop() {
    try {
      for await (const m of this.q) {
        this.lastActive = Date.now();
        this.handle(m);
      }
      this.setStatus("closed");
    } catch (e) {
      this.emit({ type: "error", message: String(e?.message || e) });
      this.setStatus("closed");
    } finally {
      for (const p of this.pending.values()) p.resolve({ behavior: "deny", message: "Session closed" });
      this.pending.clear();
      if (runs.get(this.key) === this) runs.delete(this.key);
      if (this.sessionId && runs.get(this.sessionId) === this) runs.delete(this.sessionId);
    }
  }
  handle(m) {
    if (m.type === "system" && m.subtype === "init") {
      if (!this.sessionId || this.sessionId !== m.session_id) {
        const old = this.sessionId;
        if (!old) noteStarted(m.session_id);
        this.sessionId = m.session_id;
        runs.set(m.session_id, this);
        broadcast({ t: "session_started", key: this.key, sessionId: m.session_id, previous: old, cwd: this.cwd });
      }
      this.emit({ type: "init", model: m.model, cwd: m.cwd, mode: m.permissionMode });
      return;
    }
    if (m.type === "stream_event" && m.parent_tool_use_id === null) {
      const ev = m.event;
      if (ev.type === "content_block_start" && ev.content_block?.type === "text") this.partial = "";
      if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") {
        this.partial += ev.delta.text;
        this.emit({ type: "delta", text: ev.delta.text });
      }
      if (ev.type === "message_start") this.setStatus("running");
      return;
    }
    if (m.type === "assistant") {
      this.partial = "";
      this.emit({ type: "assistant", sub: m.parent_tool_use_id !== null, content: m.message?.content || [] });
      return;
    }
    if (m.type === "user") {
      const content = m.message?.content;
      if (Array.isArray(content)) {
        const results = content.filter((c) => c.type === "tool_result");
        if (results.length) this.emit({ type: "tool_results", sub: m.parent_tool_use_id !== null, results: results.map(slimResult) });
      }
      return;
    }
    if (m.type === "result") {
      this.emit({
        type: "result",
        subtype: m.subtype,
        isError: m.is_error,
        text: m.subtype === "success" ? undefined : (m.errors || []).join("; "),
        cost: m.total_cost_usd,
        durationMs: m.duration_ms,
      });
      this.setStatus("idle");
      if (!this.stopped) notify(this.sessionId, m.is_error ? "Stopped with an error" : "Finished");
      this.stopped = false;
      if (config.refreshApp && inApp(this.sessionId)) refreshApp(this.sessionId);
      return;
    }
    if (m.type === "system" && m.subtype === "status" && m.status === "compacting") {
      this.emit({ type: "note", text: "Compacting conversation…" });
    }
    if (m.type === "system" && m.subtype === "compact_boundary") this.emit({ type: "note", text: "Conversation compacted" });
    if (m.type === "auth_status" && m.error) this.emit({ type: "error", message: m.error });
  }
  askPermission(toolName, input, { signal, suggestions, decisionReason }) {
    const id = crypto.randomUUID();
    const isQuestion = toolName === "AskUserQuestion";
    const payload = { id, toolName, input, decisionReason, canAlways: !!(suggestions && suggestions.length), question: isQuestion };
    return new Promise((resolve) => {
      this.pending.set(id, { resolve, payload, input, suggestions });
      this.setStatus("waiting");
      notify(this.sessionId, isQuestion ? "Has a question for you" : "Needs your approval");
      this.emit({ type: "permission", ...payload });
      signal?.addEventListener("abort", () => {
        if (this.pending.delete(id)) {
          this.emit({ type: "permission_done", id });
          resolve({ behavior: "deny", message: "Cancelled" });
        }
      });
    });
  }
  decide(id, decision, answers) {
    const p = this.pending.get(id);
    if (!p) return;
    this.pending.delete(id);
    let result;
    if (p.payload.question) {
      result = decision === "deny"
        ? { behavior: "deny", message: "The user dismissed the question." }
        : { behavior: "allow", updatedInput: { ...p.input, answers: answers || {} } };
    } else if (decision === "allow") result = { behavior: "allow", updatedInput: p.input };
    else if (decision === "always") result = { behavior: "allow", updatedInput: p.input, updatedPermissions: p.suggestions || [] };
    else result = { behavior: "deny", message: "The user denied this from Wasla." };
    p.resolve(result);
    this.emit({ type: "permission_done", id, decision });
    this.setStatus("running");
  }
  send(text, images) {
    const content = [];
    for (const img of images || []) {
      content.push({ type: "image", source: { type: "base64", media_type: img.media_type, data: img.data } });
    }
    if (text) content.push({ type: "text", text });
    this.inbox.push({ type: "user", parent_tool_use_id: null, message: { role: "user", content } });
    this.lastActive = Date.now();
    this.stopped = false;
    this.setStatus("running");
    if (config.refreshApp && inApp(this.sessionId)) setTimeout(refreshApp, 3000, this.sessionId); // once the message is saved
    this.emit({ type: "user", content: content.map((c) => (c.type === "image" ? { type: "image" } : c)) });
  }
  async interrupt() {
    if (["running", "starting", "waiting"].includes(this.status)) this.stopped = true; // you stopped it: no need to notify
    try { await this.q.interrupt(); } catch {}
  }
  async setMode(mode) {
    this.mode = mode;
    try { await this.q.setPermissionMode(mode); this.emit({ type: "mode", mode }); } catch (e) { this.emit({ type: "error", message: String(e?.message || e) }); }
  }
  async setModel(model) {
    this.model = model;
    try { await this.q.setModel(model || undefined); this.emit({ type: "model", model }); } catch (e) { this.emit({ type: "error", message: String(e?.message || e) }); }
  }
  close() {
    this.inbox.close();
    try { this.q.close?.(); } catch {}
  }
  snapshot() {
    return {
      key: this.key,
      sessionId: this.sessionId,
      status: this.status,
      mode: this.mode,
      model: this.model,
      partial: this.partial,
      pending: [...this.pending.values()].map((p) => p.payload),
    };
  }
}

function slimResult(r) {
  let text = "";
  if (typeof r.content === "string") text = r.content;
  else if (Array.isArray(r.content)) text = r.content.map((c) => (c.type === "text" ? c.text : c.type === "image" ? "[image]" : "")).join("\n");
  if (text.length > 4000) text = text.slice(0, 4000) + "\n…";
  return { tool_use_id: r.tool_use_id, is_error: !!r.is_error, text };
}

// ---------- the same chat open elsewhere ----------
// The Claude app and terminals run their own Claude process on the same transcript. Two processes
// do not see each other's turns, so a chat that is used from both sides at once splits in two.
const CLAUDE_DIR = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude");
function openElsewhere(sessionId) {
  const dir = path.join(CLAUDE_DIR, "sessions");
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)); } catch {}
  for (const f of files) {
    try {
      const s = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      if (s.sessionId !== sessionId || s.entrypoint === "sdk-ts") continue;
      process.kill(s.pid, 0); // throws if that process is gone
      return { busy: !!s.status && s.status !== "idle", app: s.entrypoint === "claude-desktop" };
    } catch {}
  }
  return null;
}
// Was the newest entry of this chat written by something other than Wasla?
function changedElsewhere(sessionId, cwd) {
  try {
    const name = sessionId + ".jsonl";
    const own = path.join(PROJECTS, path.resolve(cwd).replace(/[^a-zA-Z0-9]/g, "-"), name);
    const file = fs.existsSync(own) ? own : fs.readdirSync(PROJECTS).map((d) => path.join(PROJECTS, d, name)).find((p) => fs.existsSync(p));
    const size = fs.statSync(file).size, len = Math.min(size, 1024 * 1024), buf = Buffer.alloc(len);
    const fd = fs.openSync(file, "r");
    try { fs.readSync(fd, buf, 0, len, size - len); } finally { fs.closeSync(fd); }
    for (const line of buf.toString("utf8").split("\n").reverse()) {
      let r; try { r = JSON.parse(line); } catch { continue; }
      if (r.uuid && r.entrypoint) return r.entrypoint !== "sdk-ts";
    }
  } catch {}
  return false;
}

// ---------- live sync ----------
// Watch every session transcript on disk, so changes made anywhere (the Claude desktop app,
// a terminal, this app) reach the phone at once.
const PROJECTS = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude"), "projects");
const changeTimers = new Map();
try {
  fs.watch(PROJECTS, { recursive: true }, (_evt, fname) => {
    if (!fname || !String(fname).endsWith(".jsonl")) return;
    const id = path.basename(String(fname), ".jsonl");
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(id) || changeTimers.has(id)) return;
    changeTimers.set(id, setTimeout(() => { changeTimers.delete(id); broadcast({ t: "session_changed", sessionId: id }); askedElsewhere(id); }, 200));
  });
} catch (e) {
  console.error("Live sync unavailable:", e.message);
}

// Tell an open chat when Claude starts or stops working on it on the PC.
const elsewhere = new Map(); // process file -> last seen "session:status"
try {
  fs.watch(path.join(CLAUDE_DIR, "sessions"), (_evt, f) => {
    if (!/^\d+\.json$/.test(String(f))) return;
    let id, now;
    try { const s = JSON.parse(fs.readFileSync(path.join(CLAUDE_DIR, "sessions", String(f)), "utf8")); id = s.sessionId; now = id + ":" + s.status; if (s.entrypoint === "claude-desktop" && s.status === "busy") caughtUp(id); }
    catch { id = elsewhere.get(f)?.split(":")[0]; now = undefined; }
    if (!id || elsewhere.get(f) === now) return;
    if (now) elsewhere.set(f, now); else elsewhere.delete(f);
    broadcast({ t: "session_changed", sessionId: id });
  });
} catch (e) { console.error("Status sync unavailable:", e.message); }

setInterval(() => {
  for (const [k, r] of runs) {
    if (r.status === "idle" && Date.now() - r.lastActive > IDLE_CLOSE_MS && r.pending.size === 0) {
      runs.delete(k);
      r.close();
    }
  }
}, 60 * 1000).unref();

// ---------- sessions API ----------
// Optional CR_ROOT: limit Wasla to sessions and folders inside one directory.
const ROOT_LIMIT = process.env.CR_ROOT ? path.resolve(process.env.CR_ROOT) : null;
const insideRoot = (p) => {
  if (!ROOT_LIMIT) return true;
  if (!p) return false;
  const rel = path.relative(ROOT_LIMIT.toLowerCase(), path.resolve(p).toLowerCase());
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
};
const isScratch = (cwd) => /AppData[\\/]+Roaming[\\/]+Claude[\\/]+scratch|AppData[\\/]+Local[\\/]+Temp|[\\/]scratch-workspaces[\\/]/i.test(cwd || "");

async function apiSessions() {
  const all = await listSessions({ limit: 300 });
  return all
    .filter((s) => !s.archived && insideRoot(s.cwd) && !(config.hideScratch && isScratch(s.cwd)))
    .map((s) => ({
      id: s.sessionId,
      title: s.customTitle || s.summary || s.firstPrompt || "(untitled)",
      cwd: s.cwd || "",
      lastModified: s.lastModified,
      branch: s.gitBranch,
      live: runs.has(s.sessionId) ? runs.get(s.sessionId).status : null,
    }));
}

// Sessions started from Wasla are not in the desktop app's sidebar, so remember them to list them separately.
const STARTED_FILE = path.join(DATA, "started.json");
let started = [];
try { started = JSON.parse(fs.readFileSync(STARTED_FILE, "utf8")); } catch {}
function noteStarted(id) {
  started = [...started.filter((x) => x !== id), id].slice(-300);
  fs.writeFileSync(STARTED_FILE, JSON.stringify(started));
}

const APP_DIR = findAppDir();
let working = null; // desktop chats: id -> was it working at the last check
if (APP_DIR) {
  watchSidebar(APP_DIR, () => { broadcast({ t: "sidebar_changed" }); checkTurns(); });
  setInterval(checkTurns, 20000).unref(); // in case a file change was missed
  checkTurns();
}

// Can this chat be on screen in the Claude app?
function inApp(id) {
  try { return !!readSidebar(APP_DIR)?.sessions.some((s) => s.id === id); } catch { return false; }
}

// ---------- phone notifications ----------
async function notify(id, body) {
  try {
    // Not for the chat that is open on screen right now.
    if (!id || [...clients].some((ws) => ws.readyState === 1 && ws.viewing === id)) return;
    let title = null;
    try { title = readSidebar(APP_DIR)?.sessions.find((s) => s.id === id)?.title; } catch {}
    if (!title) { const i = await getSessionInfo(id).catch(() => null); title = i?.customTitle || i?.summary || i?.firstPrompt; }
    await push.send({ id, title: String(title || "Claude").slice(0, 120), body });
  } catch (e) { console.error("Notification failed:", e.message); }
}
// Claude asked something in the Claude app or a terminal and waits for the answer: tell the phone once.
const asked = new Set(), askTimers = new Map();
function askedElsewhere(id) {
  if (askTimers.has(id) || !push.count()) return;
  askTimers.set(id, setTimeout(async () => {
    askTimers.delete(id);
    try {
      if (runs.get(id)?.pending.size || !openElsewhere(id)) return;
      const file = transcriptFile(PROJECTS, id), q = file && openQuestion(file);
      if (q?.kind !== "ask" || asked.has(q.id)) return;
      asked.add(q.id);
      if (ROOT_LIMIT && !insideRoot((await getSessionInfo(id).catch(() => null))?.cwd)) return;
      notify(id, "Has a question for you");
    } catch {}
  }, 1500));
}
const doneText = (id) => { try { return openQuestion(transcriptFile(PROJECTS, id))?.kind === "next" ? "Finished, with a question for you" : "Finished"; } catch { return "Finished"; } };
// Chats running in the Claude desktop app: notify when one goes from working to done.
function checkTurns() {
  let side = null;
  try { side = readSidebar(APP_DIR); } catch {}
  if (!side) return;
  const now = new Map(side.sessions.filter((s) => insideRoot(s.cwd)).map((s) => [s.id, s.working]));
  for (const [id, busy] of now) if (!busy && working?.get(id)) notify(id, doneText(id));
  working = now;
}

// The side menu: the same sections, projects, order and chats as the Claude desktop app.
async function apiSidebar() {
  let side = null;
  try { side = readSidebar(APP_DIR); } catch (e) { console.error("Sidebar mirror unavailable:", e.message); }
  if (!side) return { layout: null, sessions: await apiSessions() };
  const live = (id) => (runs.has(id) ? runs.get(id).status : null);
  const sessions = side.sessions.filter((s) => insideRoot(s.cwd)).map((s) => ({
    id: s.id, title: s.title, cwd: s.cwd, lastModified: s.last, branch: s.branch, fromApp: true,
    live: live(s.id) || (s.working ? "running" : null),
  }));
  const own = started.filter((id) => !side.known.has(id));
  const layout = side.layout;
  if (own.length) {
    const mine = (await listSessions({ limit: 300 })).filter((s) => own.includes(s.sessionId) && insideRoot(s.cwd)).map((s) => ({
      id: s.sessionId, title: s.customTitle || s.summary || s.firstPrompt || "(untitled)", cwd: s.cwd || "", lastModified: s.lastModified, branch: s.gitBranch, live: live(s.sessionId),
    })).sort((a, b) => b.lastModified - a.lastModified);
    sessions.push(...mine);
    if (mine.length) layout.push({ id: "wasla", name: "Wasla", projects: [{ key: "wasla", name: "Started in Wasla", rows: mine.map((s) => ({ id: s.id, depth: 0 })) }] });
  }
  return { layout, sessions };
}

// Files this chat was saved in before (the Claude app starts a new one now and then), oldest first.
function olderFiles(id) {
  try { return (readSidebar(APP_DIR)?.sessions.find((x) => x.id === id)?.prior || []).map((p) => transcriptFile(PROJECTS, p)).filter(Boolean); } catch { return []; }
}
function apiMessages(id, query) {
  const file = transcriptFile(PROJECTS, id);
  if (!file) return { messages: [], earlier: false, plan: null, question: null };
  const from = query.get("from") || undefined, more = Math.min(Number(query.get("more")) || 0, 2000);
  const r = readTranscript(file, { from, more, older: olderFiles(id) });
  const run = runs.get(id), other = openElsewhere(id);
  const busyHere = !!run && ["running", "starting", "waiting"].includes(run.status);
  // Questions of chats run from here are already shown as cards that can be answered.
  if (r.question && ((r.question.kind === "ask" && run?.pending.size) || (r.question.kind === "next" && (busyHere || other?.busy)))) r.question = null;
  if (r.question) r.question.onPc = r.question.kind === "ask" && !!other;
  return { ...r, elsewhere: other?.busy ? (other.app ? "app" : "terminal") : null };
}

async function apiBrowse(dir) {
  if (ROOT_LIMIT && (!dir || !insideRoot(dir))) dir = ROOT_LIMIT;
  if (!dir) {
    // Drives on Windows, plus the home folder.
    const drives = [];
    for (const l of "CDEFGHIJ") if (fs.existsSync(`${l}:\\`)) drives.push(`${l}:\\`);
    return { dir: "", parent: null, entries: [os.homedir(), ...drives].map((p) => ({ name: p, path: p })) };
  }
  const abs = path.resolve(dir);
  const items = await fsp.readdir(abs, { withFileTypes: true });
  const entries = items
    .filter((d) => d.isDirectory() && !d.name.startsWith(".") && !["node_modules", "$RECYCLE.BIN", "System Volume Information"].includes(d.name))
    .map((d) => ({ name: d.name, path: path.join(abs, d.name) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const parent = path.dirname(abs) === abs || (ROOT_LIMIT && abs.toLowerCase() === ROOT_LIMIT.toLowerCase()) ? (ROOT_LIMIT ? null : "") : path.dirname(abs);
  return { dir: abs, parent, entries };
}

// ---------- HTTP ----------
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/manifest+json" };

function send(res, code, body, headers = {}) {
  const isObj = typeof body === "object" && !Buffer.isBuffer(body);
  res.writeHead(code, { "content-type": isObj ? "application/json" : "text/plain", "cache-control": "no-store", ...headers });
  res.end(isObj ? JSON.stringify(body) : body);
}
async function readBody(req, limit = 1e6) {
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > limit) throw new Error("too large"); chunks.push(c); }
  const s = Buffer.concat(chunks).toString("utf8");
  return s ? JSON.parse(s) : {};
}
// ---------- fingerprint sign-in (WebAuthn passkeys) ----------
// The phone's platform authenticator (fingerprint or face) signs a one-time challenge with a key
// that never leaves the phone; the server keeps only the public key.
const b64url = (buf) => Buffer.from(buf).toString("base64url");
const fromB64url = (s) => Buffer.from(String(s || ""), "base64url");
const rpIdOf = (req) => (req.headers.host || "").split(":")[0];
const originOf = (req) => {
  const host = req.headers.host || "";
  const https = req.headers["x-forwarded-proto"] === "https" || /\.ts\.net$/.test(host.split(":")[0]);
  return `${https ? "https" : "http"}://${host}`;
};
const challenges = new Map(); // challenge -> {type, expires}
function newChallenge(type) {
  const c = b64url(crypto.randomBytes(32));
  challenges.set(c, { type, expires: Date.now() + 2 * 60 * 1000 });
  for (const [k, v] of challenges) if (v.expires < Date.now()) challenges.delete(k);
  return c;
}
function checkClientData(req, clientDataB64, type) {
  let cd;
  try { cd = JSON.parse(fromB64url(clientDataB64).toString("utf8")); } catch { return "Bad client data"; }
  if (cd.type !== `webauthn.${type}`) return "Wrong request type";
  const ch = challenges.get(cd.challenge);
  if (!ch || ch.type !== type || ch.expires < Date.now()) return "Expired request, try again";
  challenges.delete(cd.challenge);
  if (cd.origin !== originOf(req)) return "Wrong origin";
  return null;
}
function checkAuthData(req, authData) {
  if (authData.length < 37) return "Bad authenticator data";
  const rpHash = crypto.createHash("sha256").update(rpIdOf(req)).digest();
  if (!authData.subarray(0, 32).equals(rpHash)) return "Wrong site";
  const flags = authData[32];
  if (!(flags & 0x01) || !(flags & 0x04)) return "Fingerprint was not confirmed";
  return null;
}
function registerPasskey(req, body) {
  const e1 = checkClientData(req, body.clientDataJSON, "create");
  if (e1) return e1;
  const authData = fromB64url(body.authenticatorData);
  const e2 = checkAuthData(req, authData);
  if (e2) return e2;
  if (!body.id || !body.publicKey) return "This browser did not return a key";
  try { crypto.createPublicKey({ key: fromB64url(body.publicKey), format: "der", type: "spki" }); } catch { return "Unsupported key"; }
  config.passkeys = (config.passkeys || []).filter((k) => k.id !== body.id);
  config.passkeys.push({ id: body.id, publicKey: body.publicKey, alg: body.publicKeyAlgorithm, rpId: rpIdOf(req), signCount: authData.readUInt32BE(33), created: Date.now() });
  saveConfig();
  return null;
}
function verifyAssertion(req, body) {
  const key = (config.passkeys || []).find((k) => k.id === body.id && k.rpId === rpIdOf(req));
  if (!key) return "Unknown fingerprint key";
  const e1 = checkClientData(req, body.clientDataJSON, "get");
  if (e1) return e1;
  const authData = fromB64url(body.authenticatorData);
  const e2 = checkAuthData(req, authData);
  if (e2) return e2;
  const signed = Buffer.concat([authData, crypto.createHash("sha256").update(fromB64url(body.clientDataJSON)).digest()]);
  const pub = crypto.createPublicKey({ key: fromB64url(key.publicKey), format: "der", type: "spki" });
  if (!crypto.verify("sha256", signed, pub, fromB64url(body.signature))) return "Fingerprint check failed";
  const count = authData.readUInt32BE(33);
  if (count !== 0 && count <= key.signCount) return "This key looks copied";
  key.signCount = count; saveConfig();
  return null;
}

const sameOrigin = (req) => {
  const o = req.headers.origin;
  if (!o) return true;
  try { return new URL(o).host === req.headers.host; } catch { return false; }
};

const server = http.createServer(async (req, res) => {
  const url = urlOf(req);
  if (!url) return send(res, 400, "bad request");
  const p = url.pathname;
  const secure = req.headers["x-forwarded-proto"] === "https" || /\.ts\.net$/.test((req.headers.host || "").split(":")[0]);
  const ip = req.headers["x-forwarded-for"]?.split(",")[0].trim() || req.socket.remoteAddress;
  try {
    if (p.startsWith("/api/")) {
      if (req.method !== "GET" && !sameOrigin(req)) return send(res, 403, { error: "bad origin" });
      const grant = () => {
        loginAttempts.delete(ip);
        // Keep the device's token if it has one, so unlocking doesn't pile up tokens.
        const t = hasDevice(req) ? getCookie(req, "cr_token") : crypto.randomBytes(32).toString("hex");
        tokens.set(t, Date.now() + TOKEN_TTL); saveTokens();
        return send(res, 200, { ok: true, unlock: newUnlock(t) }, {
          "set-cookie": `cr_token=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${TOKEN_TTL / 1000}${secure ? "; Secure" : ""}`,
        });
      };
      if (p === "/api/login-methods") {
        return send(res, 200, { device: hasDevice(req), pinLength: config.pinLength || 0, passkey: (config.passkeys || []).some((k) => k.rpId === rpIdOf(req)), pin: !!config.pin });
      }
      if (p === "/api/login" && req.method === "POST") {
        if (rateLimited(ip)) return send(res, 429, { error: "Too many attempts. Wait 10 minutes." });
        const { password, pin } = await readBody(req);
        const ok = typeof pin === "string"
          ? !!config.pin && checkPassword(pin, config.pin)
          : typeof password === "string" && checkPassword(password, config.password);
        if (!ok) { noteFailure(ip); return send(res, 401, { error: typeof pin === "string" ? "Wrong PIN" : "Wrong password" }); }
        // A PIN saved before auto-unlock existed has no stored length: learn it from this correct entry.
        if (typeof pin === "string" && !config.pinLength) { config.pinLength = pin.length; saveConfig(); }
        return grant();
      }
      if (p === "/api/passkey/login-options" && req.method === "POST") {
        const rpId = rpIdOf(req);
        const keys = (config.passkeys || []).filter((k) => k.rpId === rpId);
        if (!keys.length) return send(res, 404, { error: "No fingerprint set up on this address" });
        return send(res, 200, { challenge: newChallenge("get"), rpId, allowCredentials: keys.map((k) => k.id), userVerification: "required" });
      }
      if (p === "/api/passkey/login" && req.method === "POST") {
        if (rateLimited(ip)) return send(res, 429, { error: "Too many attempts. Wait 10 minutes." });
        const err = verifyAssertion(req, await readBody(req));
        if (err) { noteFailure(ip); return send(res, 401, { error: err }); }
        return grant();
      }
      if (!isAuthed(req)) return send(res, 401, { error: "login required" });
      if (p === "/api/passkey/register-options" && req.method === "POST") {
        const rpId = rpIdOf(req);
        return send(res, 200, {
          challenge: newChallenge("create"),
          rp: { id: rpId, name: "Wasla" },
          user: { id: b64url(crypto.createHash("sha256").update("owner").digest().subarray(0, 16)), name: "owner", displayName: "Wasla" },
          pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
          authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" },
          excludeCredentials: (config.passkeys || []).filter((k) => k.rpId === rpId).map((k) => k.id),
          timeout: 60000,
        });
      }
      if (p === "/api/passkey/register" && req.method === "POST") {
        const err = registerPasskey(req, await readBody(req));
        if (err) return send(res, 400, { error: err });
        return send(res, 200, { ok: true });
      }
      if (p === "/api/passkey/remove" && req.method === "POST") {
        config.passkeys = []; saveConfig();
        return send(res, 200, { ok: true });
      }
      if (p === "/api/pin" && req.method === "POST") {
        const { pin } = await readBody(req);
        if (pin === null) { delete config.pin; delete config.pinLength; saveConfig(); return send(res, 200, { ok: true }); }
        if (!/^\d{6,10}$/.test(String(pin))) return send(res, 400, { error: "PIN must be 6 to 10 digits" });
        config.pin = hashPassword(String(pin)); config.pinLength = String(pin).length; saveConfig();
        return send(res, 200, { ok: true });
      }
      if (p === "/api/push/key") return send(res, 200, { key: push.publicKey });
      if (p === "/api/push/subscribe" && req.method === "POST") {
        const ok = push.add(await readBody(req), getCookie(req, "cr_token"));
        return ok ? send(res, 200, { ok }) : send(res, 400, { error: "Bad subscription" });
      }
      if (p === "/api/push/unsubscribe" && req.method === "POST") {
        push.remove((await readBody(req)).endpoint);
        return send(res, 200, { ok: true });
      }
      if (p === "/api/push/test" && req.method === "POST") {
        const sent = await push.send({ id: "", title: "Wasla", body: "Notifications are working." }, getCookie(req, "cr_token"));
        return sent ? send(res, 200, { ok: true }) : send(res, 502, { error: "Could not send it. Turn notifications off and on again." });
      }
      if (p === "/api/logout" && req.method === "POST") {
        unlocks.delete(unlockKeyOf(req));
        tokens.delete(getCookie(req, "cr_token")); saveTokens();
        return send(res, 200, { ok: true }, { "set-cookie": "cr_token=; Path=/; Max-Age=0" });
      }
      if (p === "/api/me") return send(res, 200, {
        ok: true, hideScratch: config.hideScratch, refreshApp: APP_DIR && canRefresh ? !!config.refreshApp : null, pin: !!config.pin,
        passkeys: (config.passkeys || []).filter((k) => k.rpId === rpIdOf(req)).length,
      });
      if (p === "/api/sessions") return send(res, 200, await apiSessions());
      if (p === "/api/sidebar") return send(res, 200, await apiSidebar());
      let m;
      // CR_ROOT also applies to requests that name a session by id.
      if (ROOT_LIMIT && (m = p.match(/^\/api\/sessions\/([0-9a-f-]{36})\//))) {
        const info = await getSessionInfo(m[1]).catch(() => null);
        if (!insideRoot(info?.cwd)) return send(res, 404, { error: "not found" });
      }
      if ((m = p.match(/^\/api\/sessions\/([0-9a-f-]{36})\/messages$/))) {
        const info = await getSessionInfo(m[1]).catch(() => null);
        return send(res, 200, { version: info ? `${info.lastModified}:${info.fileSize || 0}` : "", ...apiMessages(m[1], url.searchParams) });
      }
      if ((m = p.match(/^\/api\/sessions\/([0-9a-f-]{36})\/image\/([0-9a-f-]{36})\/(\d+)$/))) {
        for (const file of [transcriptFile(PROJECTS, m[1]), ...olderFiles(m[1])]) {
          const img = file && readImage(file, m[2], Number(m[3]));
          if (img) { res.writeHead(200, { "content-type": img.type, "cache-control": "private, no-store", "x-content-type-options": "nosniff" }); return res.end(img.data); }
        }
        return send(res, 404, { error: "not found" });
      }
      if ((m = p.match(/^\/api\/sessions\/([0-9a-f-]{36})\/version$/))) {
        const info = await getSessionInfo(m[1]).catch(() => null);
        return send(res, 200, { version: info ? `${info.lastModified}:${info.fileSize || 0}` : "" });
      }
      if ((m = p.match(/^\/api\/sessions\/([0-9a-f-]{36})\/rename$/)) && req.method === "POST") {
        const { title } = await readBody(req);
        await renameSession(m[1], String(title || "").slice(0, 200));
        return send(res, 200, { ok: true });
      }
      if (p === "/api/browse") return send(res, 200, await apiBrowse(url.searchParams.get("dir")));
      if (p === "/api/settings" && req.method === "POST") {
        const body = await readBody(req);
        if (typeof body.hideScratch === "boolean") config.hideScratch = body.hideScratch;
        if (typeof body.refreshApp === "boolean") { config.refreshApp = body.refreshApp; if (!body.refreshApp) cancelRefresh(); }
        if (body.newPassword) {
          if (!checkPassword(String(body.currentPassword || ""), config.password)) return send(res, 401, { error: "Current password is wrong" });
          if (String(body.newPassword).length < 8) return send(res, 400, { error: "Use at least 8 characters" });
          config.password = hashPassword(String(body.newPassword));
          tokens = new Map([[getCookie(req, "cr_token"), Date.now() + TOKEN_TTL]]); saveTokens();
          for (const [k, v] of unlocks) if (v.device !== getCookie(req, "cr_token")) unlocks.delete(k);
          try { fs.unlinkSync(path.join(process.env.CR_DATA ? DATA : ROOT, "PASSWORD.txt")); } catch {}
        }
        saveConfig();
        return send(res, 200, { ok: true });
      }
      return send(res, 404, { error: "not found" });
    }
    // static files
    let file = p === "/" ? "/index.html" : p;
    const abs = path.normalize(path.join(PUBLIC, file));
    if (!abs.startsWith(PUBLIC)) return send(res, 403, "forbidden");
    const data = await fsp.readFile(abs).catch(() => null);
    if (!data) return send(res, 404, "not found");
    res.writeHead(200, { "content-type": MIME[path.extname(abs)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(data);
  } catch (e) {
    console.error(e);
    send(res, 500, { error: String(e?.message || e) });
  }
});

// ---------- WebSocket ----------
const wss = new WebSocketServer({ noServer: true, maxPayload: 25 * 1024 * 1024 });
server.on("upgrade", (req, socket, head) => {
  if (urlOf(req)?.pathname !== "/ws" || !sameOrigin(req) || !isAuthed(req)) {
    socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
    return socket.destroy();
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
});

wss.on("connection", (ws) => {
  clients.add(ws);
  ws.on("close", () => clients.delete(ws));
  ws.isAlive = true;
  ws.on("pong", () => (ws.isAlive = true));
  ws.on("message", (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    // One at a time, so messages keep their order while a session is being checked.
    ws.queue = (ws.queue || Promise.resolve())
      .then(() => onClientMessage(ws, msg))
      .catch((e) => ws.send(JSON.stringify({ t: "error", message: String(e?.message || e) })));
  });
});
setInterval(() => {
  for (const ws of clients) {
    if (!ws.isAlive) { ws.terminate(); clients.delete(ws); continue; }
    ws.isAlive = false; ws.ping();
  }
}, 30000).unref();

async function onClientMessage(ws, msg) {
  const reply = (o) => ws.send(JSON.stringify(o));
  switch (msg.t) {
    case "viewing": ws.viewing = msg.id || null; break;
    case "watch": {
      const r = runs.get(msg.key);
      reply({ t: "snapshot", key: msg.key, run: r ? r.snapshot() : null });
      break;
    }
    case "send": {
      let r = runs.get(msg.key);
      const sid = r?.sessionId || (!msg.isNew && /^[0-9a-f-]{36}$/.test(msg.key) ? msg.key : null);
      const other = sid && openElsewhere(sid);
      if (other?.busy) {
        return reply({ t: "error", key: msg.key, text: String(msg.text || ""), message: `Not sent: Claude is still working on this chat ${other.app ? "in the Claude app" : "in a terminal"} on your PC. Send it again when that finishes.` });
      }
      // The chat moved on without this process: start a fresh one, so it reads the new messages first.
      if (r && r.status === "idle" && !r.pending.size && changedElsewhere(sid, r.cwd)) {
        const next = new Run({ key: r.key, sessionId: sid, cwd: r.cwd, model: r.model, mode: r.mode });
        r.replaced = true; r.close();
        for (const [k, v] of runs) if (v === r) runs.set(k, next);
        r = next;
      }
      if (!r || r.status === "closed") {
        const cwd = msg.cwd && fs.existsSync(msg.cwd) && insideRoot(msg.cwd) ? msg.cwd : null;
        if (!cwd) return reply({ t: "error", key: msg.key, message: "Folder not found: " + msg.cwd });
        const isExisting = /^[0-9a-f-]{36}$/.test(msg.key) && !msg.isNew;
        if (ROOT_LIMIT && isExisting && !insideRoot((await getSessionInfo(msg.key).catch(() => null))?.cwd)) {
          return reply({ t: "error", key: msg.key, message: "That session is outside the allowed folder." });
        }
        r = runs.get(msg.key); // another device may have started it during the check
        if (!r || r.status === "closed") r = new Run({ key: msg.key, sessionId: isExisting ? msg.key : null, cwd, model: msg.model, mode: msg.mode });
        runs.set(msg.key, r);
      }
      r.send(String(msg.text || ""), Array.isArray(msg.images) ? msg.images.slice(0, 6) : []);
      if (other?.app) r.emit({ type: "note", text: "This chat is also open in the Claude app on your PC. " + (config.refreshApp && canRefresh ? "It refreshes by itself after a short pause there. To continue there right away, press F5 first." : "Press F5 there to see these messages before you continue.") });
      break;
    }
    case "decide": {
      const r = runs.get(msg.key);
      r?.decide(msg.id, msg.decision, msg.answers);
      break;
    }
    case "interrupt": runs.get(msg.key)?.interrupt(); break;
    case "mode": runs.get(msg.key)?.setMode(msg.mode); break;
    case "model": runs.get(msg.key)?.setModel(msg.model); break;
    case "close": { const r = runs.get(msg.key); if (r) { r.close(); } break; }
  }
}

server.listen(PORT, HOST, () => console.log(`Wasla on http://${HOST}:${PORT}`));
