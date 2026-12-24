// Keeps the Claude desktop app up to date with the phone. The app does not notice messages that Wasla
// adds to a chat until it reloads, so when a phone message is sent and when its reply is done, this has
// refresh-app.ps1 reload it (F5) at a moment that does not disturb the person at the PC. Windows only.
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT = process.env.CR_REFRESH_SCRIPT || path.join(path.dirname(fileURLToPath(import.meta.url)), "refresh-app.ps1");
export const canRefresh = process.platform === "win32";

let waiting = null; // the helper that waits for a good moment; one covers every chat
const behind = new Set(); // chats with phone messages that the app may not show yet
export function refreshApp(id) {
  if (!canRefresh) return;
  behind.add(id);
  if (waiting) return;
  let out = "";
  const p = waiting = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", SCRIPT, "-Owner", String(process.pid)], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  for (const s of [p.stdout, p.stderr]) s.on("data", (d) => { out = (out + d).slice(-500); });
  const done = () => { if (waiting === p) { waiting = null; behind.clear(); console.log("Claude app refresh:", out.trim() || "stopped"); } };
  p.on("error", (e) => { out = e.message; done(); }).on("close", done);
}
export function cancelRefresh() { const p = waiting; waiting = null; behind.clear(); p?.kill(); }
// The app loads the missing messages itself when the chat is continued there.
export function caughtUp(id) { if (behind.delete(id) && !behind.size) cancelRefresh(); }
