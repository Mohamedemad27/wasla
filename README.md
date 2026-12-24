<p align="center">
  <img src="public/icon-512.png" width="96" alt="Wasla logo">
</p>

<h1 align="center">Wasla</h1>
<p align="center"><em>by Mohamed Emad</em></p>
<p align="center">Your private line to Claude Code: run Claude Code on your computer and drive it from your phone.</p>

---

**Wasla** (Arabic for *"the link"*) is a small, self-hosted web app. It runs on the computer where
[Claude Code](https://code.claude.com) is installed, and you open it from your phone as an installable app.
You see all your Claude Code sessions, continue any of them or start new ones in any folder, watch replies
stream in, approve or deny actions, send screenshots, and dictate messages by voice.

It does not use the Claude account's Remote Control. Nothing goes through a shared account: the app runs on
your own machine, and only devices on **your own private Tailscale network** can reach it, behind a
fingerprint, PIN or password lock.

<p align="center">
  <img src="docs/screenshots/chat.jpg" width="230" alt="A session: tool calls folded into one line, then Claude's reply">
  &nbsp;
  <img src="docs/screenshots/approval.jpg" width="230" alt="Approval card: Allow once, Always allow, Deny">
  &nbsp;
  <img src="docs/screenshots/diff-light.jpg" width="230" alt="Light theme with an expanded edit showing the diff">
</p>

> Wasla is an independent project. It is not made by, affiliated with, or endorsed by Anthropic.
> It uses the official [Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview) to run Claude Code.

## Contents

- [Screenshots](#screenshots)
- [Features](#features)
- [How it works](#how-it-works)
- [Requirements](#requirements)
- [Setup, step by step](#setup-step-by-step)
- [Daily use](#daily-use)
- [Security model](#security-model)
- [Configuration](#configuration)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)
- [Project layout](#project-layout)

## Screenshots

| Lock screen | Sessions | New session |
|:---:|:---:|:---:|
| <img src="docs/screenshots/lock.jpg" width="220" alt="Lock screen with PIN"> | <img src="docs/screenshots/sessions.jpg" width="220" alt="Sessions grouped by project folder"> | <img src="docs/screenshots/new-session.jpg" width="220" alt="New session screen with folder picker"> |
| Unlock with fingerprint or a PIN, every time it opens. | Every Claude Code session, grouped by folder. | Pick a folder, then tell Claude what to do. |

| Conversation | Approvals | Diffs, light theme |
|:---:|:---:|:---:|
| <img src="docs/screenshots/chat.jpg" width="220" alt="Conversation"> | <img src="docs/screenshots/approval.jpg" width="220" alt="Approval card"> | <img src="docs/screenshots/diff-light.jpg" width="220" alt="Diff in light theme"> |
| Tool calls fold into one line; replies stream in. | Allow once, Always allow or Deny. | Tap any step to see the command, output or diff. |

*Screenshots use made-up demo projects.*

## Features

- **All your sessions in one place.** Every Claude Code session on the computer, grouped by project folder,
  with search. Sessions started in a terminal or the Claude desktop app show up too.
- **Live, in real time.** Replies stream word by word. Changes made to a session anywhere else on the
  computer appear on the phone at once (the server watches the session files).
- **Start new sessions in any folder.** Pick from recent folders or browse the disk.
- **Clean conversation view.** Replies rendered as Markdown; tool calls folded into one line
  ("Read 2 files, edited 3 files, ran a command") that you can expand for commands, outputs and diffs.
- **Approvals.** Allow once, Always allow, or Deny, the same choices as Claude Code. Claude's multiple-choice
  questions appear as tappable cards.
- **Permission modes and models.** Auto (default), Ask before every action, Auto-accept edits, Plan;
  Default, Opus, Sonnet or Haiku.
- **Voice typing** in Arabic or English, and **image attachments** (resized on the phone before upload).
- **Stop** a running turn at any time.
- **Locked on every open.** Unlock with your fingerprint (passkey), a PIN that unlocks as soon as you type the
  last digit, or your password. The app locks again after 2 minutes in the background.
- **Installable.** Add it to your home screen; it opens full screen with its own icon.
- **Light and dark themes** that follow your phone.

## How it works

```
 Phone (Wasla app) ──HTTPS──▶ Tailscale (your private network) ──▶ Your computer
                                                                    ├─ Wasla server (127.0.0.1:8787)
                                                                    └─ Claude Code (via the Agent SDK)
```

1. `server.mjs` listens on `127.0.0.1` only, so nothing else on your network or the internet can reach it.
2. `tailscale serve` publishes it as `https://<your-computer>.<your-tailnet>.ts.net`, reachable only by
   devices signed in to your Tailscale account, with a valid HTTPS certificate.
3. The server runs Claude Code through the official Claude Agent SDK, using the Claude Code sign-in already
   on the computer, and reads sessions from Claude Code's own session files.

## Requirements

| What | Notes |
|---|---|
| A computer that stays on | Windows, macOS or Linux. Wasla runs here, next to your code. |
| [Node.js](https://nodejs.org) 20 or newer | `node --version` to check. |
| [Claude Code](https://code.claude.com) | Installed and signed in on that computer (`claude` works in a terminal). |
| A [Tailscale](https://tailscale.com) account | Free for personal use. Use an account that only you use. |
| A phone with Chrome (Android) or Safari (iPhone) | Voice typing works best in Chrome. |

## Setup, step by step

### 1. Get the code

```bash
git clone https://github.com/<your-user>/wasla.git
cd wasla
npm install
```

### 2. Sign in to Claude Code on the computer

Wasla uses the computer's Claude Code sign-in. Open a normal terminal (not one started from inside another
Claude app) and run:

```bash
claude auth login
```

Then check it works:

```bash
claude -p "Reply with: pong"
```

### 3. Start Wasla

```bash
npm start
```

You should see `Wasla on http://127.0.0.1:8787`.

On the **first run**, Wasla creates a random password and writes it to `PASSWORD.txt` in the project
folder. Open that file and keep the password somewhere safe. You will change it in step 8, which also
deletes the file.

### 4. Install Tailscale on the computer and the phone

1. Install Tailscale on the computer from [tailscale.com/download](https://tailscale.com/download) and sign in.
2. Install the **Tailscale** app on your phone (Google Play or App Store), sign in with the **same account**,
   allow the VPN connection when asked, and tap **Connect**.
3. Both devices should now be listed in the Tailscale app.

> Tailscale only carries traffic between your own devices. Your other phone traffic is unaffected.

### 5. Publish Wasla on your private network

On the computer:

```bash
tailscale serve --bg 8787
```

The first time, Tailscale may print a link asking you to enable **Serve** and **HTTPS certificates** for your
tailnet. Open it, enable them, and run the command again. It then prints your address, for example:

```
https://my-pc.tail1234.ts.net/
|-- proxy http://127.0.0.1:8787
```

> Use `tailscale serve`, **never** `tailscale funnel`. Funnel would put Wasla on the public internet.

To stop publishing later: `tailscale serve --https=443 off`.

### 6. Open Wasla on your phone

1. Make sure Tailscale shows **Connected** on the phone.
2. Open the `https://...ts.net` address in Chrome (Android) or Safari (iPhone).
3. Sign in with the password from `PASSWORD.txt`.

### 7. Install it as an app

- **Android (Chrome):** menu **⋮** → **Install app** (or **Add to Home screen**).
- **iPhone (Safari):** **Share** → **Add to Home Screen**.

Wasla now has its own icon and opens full screen.

### 8. Secure it

Open the menu (☰) → **Settings**:

1. **Change password.** Enter the password from `PASSWORD.txt` and a new one (8+ characters).
   `PASSWORD.txt` is deleted automatically.
2. **Fingerprint → Set up.** Touch the sensor when asked. From now on Wasla asks for your fingerprint every
   time it opens. (Needs the `https://` address.)
3. **PIN → Save** a 6 to 10 digit PIN as a fallback. Wasla unlocks as soon as you type the last digit.

You're done.

## Daily use

- **Start Wasla** on the computer with `npm start` (or, on Windows, double-click `start-hidden.vbs` to run it
  with no window; logs go to `data/server.log`). `tailscale serve --bg` keeps running on its own.
- **Open a session:** tap ☰ and pick one. The header shows the session title, folder and git branch.
- **New session:** tap the pencil icon, choose the folder with the 📁 chip, then type.
- **Approve actions:** cards appear in the chat with Allow once / Always allow / Deny.
- **Voice:** tap the microphone; tap **ع / EN** to switch between Arabic and English.
- **Images:** tap **+** to attach screenshots or photos.
- **Stop:** while Claude is working, the send button turns into a stop button.
- **Rename a session:** tap its title at the top.

## Security model

- **Not on the internet.** The server binds to `127.0.0.1`. The only way in is through `tailscale serve`, which
  accepts only devices signed in to your tailnet.
- **Locked on every open.** A signed-in device keeps a 30-day device cookie, but every API call and the live
  connection also need an *unlock key* that lives only in the page's memory. Closing or reloading the app, or
  leaving it in the background for 2 minutes, locks it. The server also drops unlock keys after 30 minutes idle.
- **Fingerprint = passkey (WebAuthn).** The fingerprint never leaves the phone. The phone signs a one-time
  challenge; the server stores only the public key and checks the signature, site and counter.
- **Brute-force limit.** 5 wrong passwords, PINs or fingerprint checks lock sign-in for 10 minutes.
- **Hashed secrets.** Password and PIN are stored as salted scrypt hashes in `data/config.json`.
- **Same-origin checks** on every write request and on the WebSocket.
- **Your files stay home.** Code, sessions and credentials never leave the computer except to Anthropic's API,
  exactly as when you use Claude Code directly.

> **Important:** Wasla can run commands and edit files on your computer, like Claude Code itself. Use a Tailscale
> account that only you use, keep your phone locked, and do not share your tailnet with others.

Files that must **never** be committed (already in `.gitignore`): `data/` (password and PIN hashes, passkeys,
tokens, logs) and `PASSWORD.txt`.

## Configuration

Environment variables, all optional:

| Variable | Default | Meaning |
|---|---|---|
| `CR_PORT` | `8787` | Port the server listens on. |
| `CR_HOST` | `127.0.0.1` | Address to bind. Keep it on `127.0.0.1` unless you know why. |
| `CR_DATA` | `./data` | Folder for config, tokens and the first-run password file. |
| `CR_ROOT` | *(none)* | Limit Wasla to one folder: only sessions and new sessions inside it, and the folder browser starts there. |
| `CLAUDE_CONFIG_DIR` | `~/.claude` | Where Claude Code keeps its sessions, if you changed it. |

Example: `CR_PORT=9000 npm start`, then `tailscale serve --bg 9000`.

**Settings in the app:** hide the Claude desktop app's scratch sessions, fingerprint, PIN, password, sign out.

**Forgot the password?** Stop Wasla, delete `data/config.json`, start it again. A new `PASSWORD.txt` is created.
Fingerprint and PIN must then be set up again.

**New icons:** edit `public/icon.svg` / `public/icon-full.svg`, then run `npm run icons`.

## Troubleshooting

| Problem | Fix |
|---|---|
| Replies say *"OAuth session expired"* or *"Failed to authenticate"* | Run `claude auth login` in a normal terminal on the computer. |
| Phone shows *"Can't reach your PC"* | Computer on? `npm start` running? Tailscale **Connected** on the phone? |
| `tailscale serve` says Serve is not enabled | Open the link it prints and enable Serve and HTTPS for your tailnet. |
| Fingerprint button missing | Open Wasla through the `https://...ts.net` address, not an IP or `http://`. Then set it up in Settings. |
| Voice says it needs https | Same: use the `https://...ts.net` address. On iPhone, voice typing may not be available; use the keyboard's microphone. |
| *"Too many attempts"* | Wait 10 minutes, then try again. |
| Old look after an update | Close the app fully and open it again (or pull down to refresh). |
| Port 8787 in use | Start with another port: `CR_PORT=8788 npm start` and `tailscale serve --bg 8788`. |

## Known limitations

- **Phone → Claude desktop app.** Messages you send from Wasla are saved to the session, but the Claude desktop
  app does not reload a session it already has open, so it won't show them until you press F5 there. On Windows,
  Wasla can do that for you: turn on **Show my messages in the Claude app on the PC** in Settings. It waits for 4
  seconds without mouse or keyboard use if the app is in front, or about 4 minutes if it is not. It does not work
  while Windows is locked.
  The other direction works live. Avoid writing to the same session from both places at once.
- **Approvals pending in the desktop app** are not visible in Wasla; answer them on the computer.
- **Sessions are not updated word by word** when they are driven from somewhere else; each message appears when
  it is complete.
- Wasla runs only while the computer is on and the server is running.

## Project layout

```
push.mjs              Phone notifications (Web Push)
refresh.mjs           Reloads the Claude desktop app after phone messages (optional, Windows)
refresh-app.ps1       Waits until the computer is idle, then presses F5 in the Claude desktop app
transcript.mjs        Reads a chat's full history, pictures, task list and open question
sidebar.mjs           Reads the Claude desktop app's sidebar (sections, projects, order, chats), read-only
server.mjs            HTTP + WebSocket server, Claude Agent SDK runs, auth, live file watching
public/index.html     App shell
public/app.js         Client: sessions, chat, streaming, approvals, voice, images, lock screen
public/style.css      Styles (light and dark)
public/sw.js          Service worker (makes the app installable; caches nothing)
public/manifest.webmanifest, public/icon*.png|svg   Install metadata and icons
make-icons.mjs        Renders the PNG icons from the SVG sources
start-hidden.vbs      Windows: start the server with no console window
docs/screenshots/     Images used in this README
data/                 Created at runtime: config, tokens, logs (git-ignored)
```

## License

[MIT](LICENSE) © 2026 Mohamed Emad

---

<p align="center">Made by <b>Mohamed Emad</b>.</p>
