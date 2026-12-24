// Keeps the Claude desktop app up to date with the phone. The app does not notice messages that Wasla
// adds to a chat until it reloads, so after a phone turn this has refresh-app.ps1 reload it (F5) as soon
// as nobody is using the PC. Windows only.
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT = process.env.CR_REFRESH_SCRIPT || path.join(path.dirname(fileURLToPath(import.meta.url)), "refresh-app.ps1");
export const canRefresh = process.platform === "win32";

let waiting = null; // the helper that waits for the PC to be idle; one covers every chat
export function refreshApp() {
  if (!canRefresh || waiting) return;
  let out = "";
  const p = waiting = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", SCRIPT, "-Owner", String(process.pid)], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  for (const s of [p.stdout, p.stderr]) s.on("data", (d) => { out = (out + d).slice(-500); });
  const done = () => { if (waiting === p) { waiting = null; console.log("Claude app refresh:", out.trim() || "stopped"); } };
  p.on("error", (e) => { out = e.message; done(); }).on("close", done);
}
export function cancelRefresh() { const p = waiting; waiting = null; p?.kill(); }
