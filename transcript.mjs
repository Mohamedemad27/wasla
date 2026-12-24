// Reads a session's saved transcript the way the Claude desktop app shows it: the whole history
// (also from before a conversation summary), messages sent mid-turn, the task list and open questions.
// Files can be large, so only what was added since the last read is parsed.
import fs from "node:fs";
import path from "node:path";

const cache = new Map(); // file -> { size, rows, byId, last }
const KEEP = 8;
const cut = (s, n) => (s.length > n ? s.slice(0, n) + "\n…" : s);

function slimInput(v, depth = 0) {
  if (typeof v === "string") return cut(v, 8000);
  if (Array.isArray(v)) return depth > 5 ? [] : v.slice(0, 200).map((x) => slimInput(x, depth + 1));
  if (v && typeof v === "object") return depth > 5 ? {} : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, slimInput(x, depth + 1)]));
  return v;
}
function slimBlocks(content) {
  if (typeof content === "string") return [{ type: "text", text: content }];
  if (!Array.isArray(content)) return [];
  const out = [];
  content.forEach((c, i) => {
    if (c.type === "text") out.push({ type: "text", text: c.text });
    else if (c.type === "image") out.push({ type: "image", n: i });
    else if (c.type === "thinking") { if (c.thinking) out.push({ type: "thinking", thinking: c.thinking }); }
    else if (c.type === "tool_use") out.push({ type: "tool_use", id: c.id, name: c.name, input: slimInput(c.input) });
    else if (c.type === "tool_result") {
      const t = typeof c.content === "string" ? c.content
        : Array.isArray(c.content) ? c.content.map((x) => (x.type === "text" ? x.text : x.type === "image" ? "[image]" : "")).join("\n") : "";
      out.push({ type: "tool_result", tool_use_id: c.tool_use_id, is_error: !!c.is_error, text: cut(t, 4000) });
    }
  });
  return out;
}

function slimRow(r, off, len) {
  if (!r.uuid || r.isSidechain) return null;
  const row = { uuid: r.uuid, parent: r.parentUuid || r.logicalParentUuid || null, off, len, kind: "link" };
  if (r.type === "system" && r.subtype === "compact_boundary") { row.kind = "summary"; return row; }
  if (r.type === "attachment" && r.attachment?.type === "queued_command") {
    if ((r.attachment.commandMode || "prompt") === "prompt") { row.kind = "user"; row.queued = true; row.content = slimBlocks(r.attachment.prompt); }
    return row;
  }
  if (r.type === "user") {
    const content = slimBlocks(r.message?.content);
    row.results = content.filter((c) => c.type === "tool_result");
    row.turn = true;
    if (!r.isMeta && !r.isCompactSummary && !r.isVisibleInTranscriptOnly) {
      row.kind = "user"; row.content = content.filter((c) => c.type !== "tool_result");
    }
  } else if (r.type === "assistant") {
    row.kind = "assistant"; row.turn = true; row.msg = r.message?.id; row.content = slimBlocks(r.message?.content);
  }
  return row;
}

function load(file) {
  const size = fs.statSync(file).size;
  let c = cache.get(file);
  if (!c || size < c.size) c = { size: 0, rows: [], byId: new Map() };
  cache.delete(file); cache.set(file, c); // newest last
  while (cache.size > KEEP) cache.delete(cache.keys().next().value);
  if (size > c.size) {
    const buf = Buffer.alloc(size - c.size), fd = fs.openSync(file, "r");
    let got = 0;
    try { got = fs.readSync(fd, buf, 0, buf.length, c.size); } finally { fs.closeSync(fd); }
    let at = 0;
    for (let nl; (nl = buf.indexOf(10, at)) !== -1 && nl < got; at = nl + 1) {
      let r; try { r = JSON.parse(buf.toString("utf8", at, nl)); } catch { continue; }
      const row = slimRow(r, c.size + at, nl - at);
      if (!row || c.byId.has(row.uuid)) continue;
      row.i = c.rows.length; c.rows.push(row); c.byId.set(row.uuid, row);
    }
    c.size += at; // a half-written last line is read next time
  }
  return c;
}

const isPrompt = (r) => r.kind === "user" && r.content.some((c) => c.type === "image" || (c.text.trim() && !/^\s*<(task-notification|system-reminder|local-command|command-)/.test(c.text)));

// The rows of the current conversation, in file order.
function thread(c) {
  let n = c.rows.findLast((r) => r.turn);
  const on = new Set(), msgs = new Set(), tools = new Set();
  while (n && !on.has(n.uuid)) {
    on.add(n.uuid);
    if (n.msg) msgs.add(n.msg);
    // The link back can point to a row that was never saved (after a summary): carry on from the row before it.
    n = c.byId.get(n.parent) || (n.kind === "summary" || n.parent ? c.rows[n.i - 1] : null);
  }
  return c.rows.filter((r) => {
    // Parallel tool calls branch off the main line, so follow them by message and call id.
    const keep = on.has(r.uuid) || (r.msg && msgs.has(r.msg)) || (r.queued && on.has(r.parent)) || r.results?.some((x) => tools.has(x.tool_use_id));
    if (keep && r.kind === "assistant") for (const b of r.content) if (b.type === "tool_use") tools.add(b.id);
    return keep;
  });
}

const PLAN = /ccd_turn__update_plan$/, WRAP = /ccd_turn__wrap_up$/;
const ACTIONS = { commit: "Commit the changes", create_pr: "Create a pull request", merge: "Merge the pull request", fix_ci: "Fix the failing checks", address_comments: "Address the review comments", resolve_conflicts: "Resolve the conflicts", verify: "Verify the change" };

// What is still open at the end of the chat: a question with its choices, and the task list.
function openItems(rows) {
  let from = rows.findLastIndex(isPrompt);
  const turn = rows.slice(from + 1), done = new Set(turn.flatMap((r) => (r.results || []).map((x) => x.tool_use_id)));
  let plan = null, question = null;
  for (const r of turn) for (const b of r.kind === "assistant" ? r.content : []) {
    if (b.type !== "tool_use") continue;
    const x = b.input || {};
    if (PLAN.test(b.name)) {
      if (Array.isArray(x.items)) plan = x.items.map((i) => ({ text: String(i.content || ""), status: i.status }));
      else if (plan) {
        if (x.advance) {
          const i = plan.findIndex((p) => p.status === "in_progress");
          if (i >= 0) plan[i].status = "completed";
          const next = plan.find((p) => p.status === "pending"); if (next) next.status = "in_progress";
        }
        for (const d of x.done || []) if (plan[d - 1]) plan[d - 1].status = "completed";
        if (plan[x.start - 1]) plan[x.start - 1].status = "in_progress";
      }
    } else if (WRAP.test(b.name)) {
      plan?.forEach((p) => (p.status = "completed"));
      const options = (Array.isArray(x.actions) ? x.actions : []).map((a) => (a.action ? ACTIONS[a.action] : a.label)).filter(Boolean);
      question = x.ask ? { id: b.id, kind: "next", recap: x.recap || "", text: x.ask, options } : null;
    } else if (b.name === "AskUserQuestion" && !done.has(b.id)) {
      question = { id: b.id, kind: "ask", questions: (x.questions || []).map((q) => ({ text: q.question, multi: !!q.multiSelect, options: (q.options || []).map((o) => ({ label: o.label, description: o.description })) })) };
    }
  }
  return { plan, question };
}

// `from`: start at this message, so an open chat keeps its place. `more`: also this many before it.
// `older`: files this chat was saved in before, oldest first. They are read only when someone scrolls back that far.
export function readTranscript(file, { from, more = 0, limit = 500, older = [] } = {}) {
  const rows = thread(load(file));
  let items = toItems(rows), unread = older.length;
  const find = () => (from ? items.findIndex((m) => m.uuid === from) : -1);
  while (from && unread && (find() < 0 || find() < more)) {
    const have = new Set(items.map((m) => m.uuid));
    let before = []; try { before = toItems(thread(load(older[--unread]))); } catch {}
    items = [...before.filter((m) => !have.has(m.uuid)), ...items];
  }
  const at = find(), start = Math.max(0, at < 0 ? items.length - limit : at - more);
  return { messages: items.slice(start), earlier: start > 0 || unread > 0, ...openItems(rows) };
}
function toItems(rows) {
  const items = [];
  for (const r of rows) {
    if (r.kind === "summary") items.push({ uuid: r.uuid, role: "summary" });
    if (r.results?.length) items.push({ uuid: r.uuid + ":r", role: "tool_results", results: r.results });
    if (r.content?.length && (r.kind === "user" || r.kind === "assistant")) items.push({ uuid: r.uuid, role: r.kind, content: r.content });
  }
  return items;
}

// The open question of a chat, from the end of its file only (cheap enough to run on every change).
export function openQuestion(file) {
  const size = fs.statSync(file).size, len = Math.min(size, 1024 * 1024), buf = Buffer.alloc(len), fd = fs.openSync(file, "r");
  try { fs.readSync(fd, buf, 0, len, size - len); } finally { fs.closeSync(fd); }
  const rows = [];
  for (const line of buf.toString("utf8").split("\n")) { try { const r = slimRow(JSON.parse(line), 0, 0); if (r) rows.push(r); } catch {} }
  return openItems(rows).question;
}

export function readImage(file, uuid, n) {
  const row = load(file).byId.get(uuid);
  if (!row) return null;
  const buf = Buffer.alloc(row.len), fd = fs.openSync(file, "r");
  try { fs.readSync(fd, buf, 0, row.len, row.off); } finally { fs.closeSync(fd); }
  const r = JSON.parse(buf.toString("utf8")), content = r.message?.content || r.attachment?.prompt;
  const src = Array.isArray(content) && content[n]?.type === "image" ? content[n].source : null;
  if (src?.type !== "base64" || !/^image\/(png|jpeg|gif|webp)$/.test(src.media_type)) return null;
  return { type: src.media_type, data: Buffer.from(src.data, "base64") };
}

export function transcriptFile(projects, id, cwd) {
  const name = id + ".jsonl";
  if (cwd) { const own = path.join(projects, path.resolve(cwd).replace(/[^a-zA-Z0-9]/g, "-"), name); if (fs.existsSync(own)) return own; }
  return fs.readdirSync(projects).map((d) => path.join(projects, d, name)).find((p) => fs.existsSync(p)) || null;
}
