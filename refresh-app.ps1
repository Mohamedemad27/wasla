# Reloads the Claude desktop app (F5), so an open chat shows the messages sent from the phone.
# If the app is already in front, a short pause in mouse and keyboard use is enough. Otherwise this waits
# until nobody has used the PC for a while, brings the app to the front, presses F5 once and puts the
# previous window back. It presses nothing else: if the app asks about unsaved work, that
# question stays for the person at the PC.
# Prints one word: reloaded (the app's log confirms it), unconfirmed (pressed, but the app did not
# reload, for example because it asked about unsaved work), already (someone reloaded it meanwhile), closed (the app is not open),
# locked (still locked when the time ran out), active (still in use then) or failed.
param(
  [int]$IdleSeconds = 210,   # Windows lets a background program change the front window after 200 seconds
  [int]$FrontSeconds = 4,    # the pause that is enough while the app is already in front
  [int]$WaitMinutes = 720,
  [int]$Owner = 0,           # stop when this process (Wasla) is gone
  [int]$ProcessId = 0,       # for tests: this process instead of the Claude app
  [string]$Log = "$env:LOCALAPPDATA\Claude\logs\main.log"
)
$ErrorActionPreference = 'Stop'
Add-Type @'
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class Win {
  delegate bool Each(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each e, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int how);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int k);
  [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, Input[] i, int size);
  [StructLayout(LayoutKind.Sequential)] struct Last { public uint size, time; }
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref Last l);
  [StructLayout(LayoutKind.Sequential)] struct Key { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct Mouse { public int x, y; public uint data, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct Either { [FieldOffset(0)] public Key key; [FieldOffset(0)] public Mouse mouse; }
  [StructLayout(LayoutKind.Sequential)] struct Input { public uint type; public Either u; }
  public static double Idle() {
    var l = new Last(); l.size = 8;
    return GetLastInputInfo(ref l) ? unchecked((uint)Environment.TickCount - l.time) / 1000.0 : 0;
  }
  public static IntPtr Find(HashSet<uint> pids) {
    IntPtr found = IntPtr.Zero;
    EnumWindows((h, l) => {
      uint p; GetWindowThreadProcessId(h, out p);
      if (!pids.Contains(p) || !IsWindowVisible(h) || GetWindowTextLength(h) == 0 || GetWindow(h, 4) != IntPtr.Zero) return true;
      var s = new StringBuilder(64); GetClassName(h, s, 64);
      if (!s.ToString().StartsWith("Chrome_WidgetWin_")) return true;
      found = h; return false;
    }, IntPtr.Zero);
    return found;
  }
  // Ctrl, Shift, Alt or a Windows key held down would turn F5 into something else.
  public static bool Held() { foreach (int k in new[] { 0x10, 0x11, 0x12, 0x5B, 0x5C }) if (GetAsyncKeyState(k) < 0) return true; return false; }
  static bool Press(ushort key, ushort scan) {
    var i = new Input[2];
    i[0].type = i[1].type = 1; i[0].u.key.vk = i[1].u.key.vk = key; i[0].u.key.scan = i[1].u.key.scan = scan; i[1].u.key.flags = 2;
    return SendInput(2, i, Marshal.SizeOf(typeof(Input))) == 2;
  }
  public static bool F5(IntPtr h) { return !Held() && GetForegroundWindow() == h && Press(0x74, 0x3F); }
  // Windows often ignores a background program that asks for the front. It allows the program that made
  // the last key press, so on later tries press a key code that no keyboard has and no program uses.
  public static bool Front(IntPtr h) {
    for (int t = 0; t < 4; t++) {
      if (GetForegroundWindow() == h) return true;
      if (t > 0) Press(0xE8, 0);
      SetForegroundWindow(h);
      System.Threading.Thread.Sleep(300);
    }
    return GetForegroundWindow() == h;
  }
}
'@
function Find-App {
  $ids = New-Object 'System.Collections.Generic.HashSet[uint32]'
  if ($ProcessId) { [void]$ids.Add([uint32]$ProcessId) }
  else { Get-Process claude -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*\WindowsApps\Claude_*\app\claude.exe' } | ForEach-Object { [void]$ids.Add([uint32]$_.Id) } }
  if ($ids.Count) { [Win]::Find($ids) } else { [IntPtr]::Zero }
}
$script:at = if (Test-Path $Log) { (Get-Item $Log).Length } else { 0 }
function Test-Reloaded { # did the app write "Reloading current URL" since this started?
  if (-not (Test-Path $Log)) { return $false }
  $f = [IO.File]::Open($Log, 'Open', 'Read', 'ReadWrite,Delete')
  try {
    if ($f.Length -lt $script:at) { $script:at = 0 } # the app started a new log file
    [void]$f.Seek($script:at, 'Begin')
    $bytes = New-Object byte[] ($f.Length - $script:at)
    $n = $f.Read($bytes, 0, $bytes.Length)
    $script:at += [Array]::LastIndexOf($bytes, [byte]10) + 1 # whole lines only; never read one twice
    return [Text.Encoding]::UTF8.GetString($bytes, 0, $n) -match 'Reloading current URL'
  } finally { $f.Dispose() }
}
$until = (Get-Date).AddMinutes($WaitMinutes); $why = 'active'; $wasLocked = $false
while ($true) {
  if (Test-Reloaded) { 'already'; exit }
  if ($Owner -and -not (Get-Process -Id $Owner -ErrorAction SilentlyContinue)) { exit }
  $app = Find-App
  if ($app -eq [IntPtr]::Zero) { 'closed'; exit }
  $front = [Win]::GetForegroundWindow()
  $locked = [bool](Get-Process LogonUI -ErrorAction SilentlyContinue)
  if ($locked) { $why = 'locked'; $wasLocked = $true }
  # Just unlocked with the app in front: refresh at once, before you start on something.
  elseif ([Win]::Idle() -ge $IdleSeconds -or ($front -eq $app -and [Win]::Idle() -ge $FrontSeconds) -or ($wasLocked -and $front -eq $app)) { break }
  else { $why = 'active'; if ($front -ne [IntPtr]::Zero) { $wasLocked = $false } }
  if ((Get-Date) -gt $until) { $why; exit }
  Start-Sleep 1
}
$small = [Win]::IsIconic($app)
if ($small) { [void][Win]::ShowWindow($app, 9) }
[void][Win]::Front($app)
$ok = [Win]::F5($app)
Start-Sleep -Milliseconds 800
if ($small) { [void][Win]::ShowWindow($app, 6) }
if ($front -ne $app -and $front -ne [IntPtr]::Zero) { [void][Win]::Front($front) }
if (-not $ok) { 'failed'; exit }
foreach ($i in 1..10) { if (Test-Reloaded) { 'reloaded'; exit }; Start-Sleep -Milliseconds 500 }
'unconfirmed'
