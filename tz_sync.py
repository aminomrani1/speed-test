#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
tz_sync.py - set the Windows time zone with one click from speed-test.html

How it works
  A web page cannot change system settings. This script registers a small
  link handler (tzsync://) for the current Windows user. After that, the
  "تنظیم تایم‌زون سیستم" button on speed-test.html launches this script,
  which asks Windows for the matching zone and applies it with `tzutil`.

Setup (once, no admin rights needed)
  1. Put this file in a folder that will not move, e.g. C:\\Tools\\tz_sync.py
  2. In CMD, from that folder:      python tz_sync.py --install
  3. When Chrome asks "Open Python?" for the first time, tick "Always allow".

Also from the page
  The link "chrome://settings/content/location" on speed-test.html opens that
  Chrome settings page in a NEW TAB OF THE SAME CHROME WINDOW you clicked in.
  (Chrome does not let web pages link to chrome:// addresses, and launching
  chrome.exe from outside can open a new window and drop the address.) So the
  script presses Ctrl+T, types the address and presses Enter - but only when
  the window in front is Chrome, and only for the pages listed in PAGES.
  If Chrome is not in front, the address is copied to the clipboard instead.

Check and test without changing anything
  python tz_sync.py --check                health report: Python, tzutil, link handler, admin, auto time zone, log
  python tz_sync.py --dry-run "Eastern Standard Time"
                                           show what would be done, change nothing
  python tz_sync.py --dry-run "tzsync://open?page=chrome-location"
                                           the same for the Chrome page action
  python tz_sync.py --log                  show where the log is and its last 20 lines

Log
  Every action (and every refused link) is written to
  %LOCALAPPDATA%\\tz_sync\\tz_sync.log - one line each, printable ASCII only.
  It is the place to look if you wonder "who asked this script to do what".

Other commands
  python tz_sync.py --uninstall            remove the link handler
  python tz_sync.py --list                 print the valid Windows zone IDs
  python tz_sync.py --version              print the version
  python tz_sync.py "Eastern Standard Time"   set a zone directly

Notes
  * Only a zone that `tzutil /l` lists can be applied; nothing else is run.
  * If Windows refuses (rare), the script asks for administrator permission.
  * If "Set time zone automatically" is ON in Windows Settings, Windows may
    switch the zone back. Turn it off to keep the change.
"""
import time
import os
import re
import subprocess
import sys
import urllib.parse

VERSION = "1.2"
PROTOCOL = "tzsync"
DRY_RUN = False        # set by --dry-run: describe, do not change anything
MAX_LOG = 200000       # bytes; the log is cut to its newest half when it grows past this
CONFIRM = False        # True = ask "change time zone?" before applying
SHOW_RESULT = True     # True = show a small result window after applying
TITLE = "تنظیم تایم‌زون"
NO_WINDOW = 0x08000000 if os.name == "nt" else 0   # no console flash
SAFE_ID = re.compile(r"^[A-Za-z0-9 .,+\-()]{1,64}$")
PAGES = {"chrome-location": "chrome://settings/content/location"}   # the only pages "open" may launch


# ---------------------------------------------------------------- helpers
def _decode(raw):
    try:
        return raw.decode("oem")             # tzutil prints in the OEM code page
    except LookupError:
        return raw.decode("utf-8", "replace")


def _run(args):
    return subprocess.run(args, capture_output=True, creationflags=NO_WINDOW)


def notify(text, kind="info", en=None):
    """Persian result window on Windows; plain print elsewhere (and in --dry-run)."""
    if DRY_RUN:
        print("[dry-run] " + (en or kind))
        return
    if not SHOW_RESULT:
        return
    if os.name == "nt":
        import ctypes
        icon = {"info": 0x40, "warn": 0x30, "error": 0x10}[kind]
        # + foreground + topmost + right-aligned + right-to-left reading
        ctypes.windll.user32.MessageBoxW(0, text, TITLE, icon | 0x10000 | 0x40000 | 0x80000 | 0x100000)
    else:
        print(text)


# ---------------------------------------------------------------- log
def log_path():
    base = os.environ.get("LOCALAPPDATA")
    if base:
        return os.path.join(base, "tz_sync", "tz_sync.log")
    return os.path.join(os.path.expanduser("~"), ".tz_sync.log")


def _clean(value, limit=160):
    """Printable ASCII only and one line, so a hostile link cannot forge log lines."""
    return re.sub(r"[^\x20-\x7e]", "?", str(value))[:limit]


def log(event, **fields):
    """Append one line to the log. Never raises: logging must not break the action."""
    if DRY_RUN:
        return
    try:
        path = log_path()
        os.makedirs(os.path.dirname(path), exist_ok=True)
        if os.path.exists(path) and os.path.getsize(path) > MAX_LOG:
            with open(path, "rb") as f:
                tail = f.read()[-MAX_LOG // 2:]
            tail = tail[tail.find(b"\n") + 1:]                      # drop the cut first line
            with open(path, "wb") as f:
                f.write(tail)
        extra = "".join("  %s=%s" % (k, _clean(v)) for k, v in fields.items())
        with open(path, "a", encoding="ascii") as f:
            f.write("%s  %s%s\n" % (time.strftime("%Y-%m-%d %H:%M:%S"), _clean(event, 40), extra))
    except Exception:
        pass


def show_log():
    path = log_path()
    print("log file: " + path)
    try:
        with open(path, encoding="ascii", errors="replace") as f:
            lines = f.read().splitlines()
    except OSError:
        print("(no log yet)")
        return 0
    print("%d lines, last %d:" % (len(lines), min(20, len(lines))))
    print("\n".join(lines[-20:]))
    return 0


def ask(text):
    if os.name == "nt":
        import ctypes
        return ctypes.windll.user32.MessageBoxW(0, text, TITLE, 0x24 | 0x10000 | 0x40000 | 0x80000 | 0x100000) == 6
    return input(text + " [y/N] ").strip().lower() == "y"


# ---------------------------------------------------------------- tzutil
def list_zones():
    out = _decode(_run(["tzutil", "/l"]).stdout)
    # output = blocks of "(UTC-05:00) Display name" + "Windows ID"; keep the IDs
    return [l.strip() for l in out.splitlines() if l.strip() and not l.strip().startswith("(")]


def current_zone():
    return _decode(_run(["tzutil", "/g"]).stdout).strip()


def set_zone(zone_id):
    return _run(["tzutil", "/s", zone_id]).returncode == 0


def _auto_zone_start():
    """Start value of the 'Auto Time Zone Updater' service (4 = disabled), or None if unreadable."""
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Services\tzautoupdate") as k:
            return winreg.QueryValueEx(k, "Start")[0]
    except Exception:
        return None


def auto_zone_is_on():
    """True when 'Set time zone automatically' looks enabled (service Start != 4)."""
    start = _auto_zone_start()
    return start is not None and start != 4


def relaunch_elevated(args):
    import ctypes
    params = " ".join('"%s"' % a.replace('"', "") for a in [os.path.abspath(__file__)] + args + ["--elevated"])
    return ctypes.windll.shell32.ShellExecuteW(None, "runas", sys.executable, params, None, 0) > 32


# ---------------------------------------------------------------- link parsing
def parse_link(url):
    """tzsync://set?win=Eastern%20Standard%20Time&tz=America%2FNew_York&utc=-300
       tzsync://open?page=chrome-location
       -> (action, {query params})"""
    u = urllib.parse.urlparse(url)
    action = u.netloc.lower()
    if u.scheme.lower() != PROTOCOL or action not in ("set", "open"):
        raise ValueError("unsupported link")
    q = urllib.parse.parse_qs(u.query)
    return action, {k: v[0] for k, v in q.items()}


# ---------------------------------------------------------------- open a Chrome page
FOCUS_WAIT = 3.0       # seconds to wait for Chrome to be the window in front
TAB_DELAY = 0.6        # seconds Chrome needs to open a new tab
VK_CONTROL, VK_RETURN, VK_T, VK_L = 0x11, 0x0D, 0x54, 0x4C
KEYEVENTF_KEYUP, KEYEVENTF_UNICODE = 0x0002, 0x0004


def combo_events(*vks):
    """Key presses for a shortcut: press the keys in order, release in reverse."""
    return [(v, 0, 0) for v in vks] + [(v, 0, KEYEVENTF_KEYUP) for v in reversed(vks)]


def text_events(text):
    """Key presses that type `text` (as Unicode, independent of the keyboard layout)."""
    events = []
    for ch in text:
        events += [(0, ord(ch), KEYEVENTF_UNICODE), (0, ord(ch), KEYEVENTF_UNICODE | KEYEVENTF_KEYUP)]
    return events


def _input_type():
    """The Win32 INPUT structure used by SendInput (fixed-width types: DWORD=32 bit, WORD=16 bit)."""
    import ctypes
    DWORD, WORD, LONG = ctypes.c_uint32, ctypes.c_uint16, ctypes.c_int32

    class MOUSEINPUT(ctypes.Structure):
        _fields_ = [("dx", LONG), ("dy", LONG), ("mouseData", DWORD),
                    ("dwFlags", DWORD), ("time", DWORD), ("dwExtraInfo", ctypes.c_size_t)]

    class KEYBDINPUT(ctypes.Structure):
        _fields_ = [("wVk", WORD), ("wScan", WORD), ("dwFlags", DWORD),
                    ("time", DWORD), ("dwExtraInfo", ctypes.c_size_t)]

    class HARDWAREINPUT(ctypes.Structure):
        _fields_ = [("uMsg", DWORD), ("wParamL", WORD), ("wParamH", WORD)]

    class _UNION(ctypes.Union):
        _fields_ = [("mi", MOUSEINPUT), ("ki", KEYBDINPUT), ("hi", HARDWAREINPUT)]

    class INPUT(ctypes.Structure):
        _anonymous_ = ("u",)
        _fields_ = [("type", DWORD), ("u", _UNION)]

    return INPUT, KEYBDINPUT


def send_events(events):
    """Send (vk, scan, flags) key events to the window in front."""
    import ctypes
    INPUT, KEYBDINPUT = _input_type()
    batch = (INPUT * len(events))()
    for i, (vk, scan, flags) in enumerate(events):
        batch[i].type = 1                                    # INPUT_KEYBOARD
        batch[i].ki = KEYBDINPUT(vk, scan, flags, 0, 0)
    return ctypes.windll.user32.SendInput(len(events), batch, ctypes.sizeof(INPUT)) == len(events)


def foreground_is_chrome():
    """True when the window in front belongs to chrome.exe."""
    import ctypes
    from ctypes import wintypes
    user32, kernel32 = ctypes.windll.user32, ctypes.windll.kernel32
    user32.GetForegroundWindow.restype = wintypes.HWND
    user32.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
    kernel32.OpenProcess.restype = wintypes.HANDLE
    kernel32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
    kernel32.QueryFullProcessImageNameW.argtypes = [wintypes.HANDLE, wintypes.DWORD, wintypes.LPWSTR, ctypes.POINTER(wintypes.DWORD)]
    kernel32.CloseHandle.argtypes = [wintypes.HANDLE]
    hwnd = user32.GetForegroundWindow()
    if not hwnd:
        return False
    pid = wintypes.DWORD(0)
    user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    handle = kernel32.OpenProcess(0x1000, False, pid.value)  # PROCESS_QUERY_LIMITED_INFORMATION
    if not handle:
        return False
    try:
        buf, size = ctypes.create_unicode_buffer(1024), wintypes.DWORD(1024)
        ok = kernel32.QueryFullProcessImageNameW(handle, 0, buf, ctypes.byref(size))
        return bool(ok) and os.path.basename(buf.value).lower() == "chrome.exe"
    finally:
        kernel32.CloseHandle(handle)


def copy_text(text):
    try:
        subprocess.run(["clip"], input=text.encode("ascii"), creationflags=NO_WINDOW, check=True)
        return True
    except Exception:
        return False


def open_page(key):
    """Open a whitelisted chrome:// page in a new tab of the Chrome window in front."""
    url = PAGES.get(key or "")
    if not url:
        log("open-rejected", page=key)
        notify("این صفحه برای باز کردن مجاز نیست.", "error", en="page not allowed: %s" % _clean(key))
        return 2
    if DRY_RUN:
        print("[dry-run] would open %s in a new tab of the Chrome window in front:" % url)
        print("[dry-run]   Ctrl+T, Ctrl+L, type the address, Enter")
        if os.name == "nt":
            print("[dry-run]   Chrome in front right now: %s (from CMD it is not - normal; after a click inside Chrome it is)"
                  % ("yes" if foreground_is_chrome() else "no"))
        return 0
    log("open", page=key)
    if os.name != "nt":
        print(url)
        return 1
    deadline = time.time() + FOCUS_WAIT
    while not foreground_is_chrome():                  # the click happened in Chrome, so it is normally in front
        if time.time() > deadline:
            copied = copy_text(url)
            log("open-result", result="chrome-not-in-front", copied=copied)
            notify("Chrome در پیش‌زمینه نبود." + ("\nآدرس کپی شد؛ در یک تب جدید بچسبان:\n" if copied else "\n") + url, "warn")
            return 1
        time.sleep(0.1)
    send_events(combo_events(VK_CONTROL, VK_T))        # new tab
    time.sleep(TAB_DELAY)
    send_events(combo_events(VK_CONTROL, VK_L))        # focus the address bar
    time.sleep(0.15)
    send_events(text_events(url))
    send_events(combo_events(VK_RETURN))
    log("open-result", result="typed")
    return 0


# ---------------------------------------------------------------- main action
def apply(zone_id, tz_name="", args=None, elevated=False):
    if not SAFE_ID.match(zone_id or ""):
        log("set-rejected", reason="bad-name", zone=zone_id)
        notify("نام منطقهٔ زمانی نامعتبر است.", "error", en="invalid zone name: %s" % _clean(zone_id))
        return 2
    if zone_id not in list_zones():
        log("set-rejected", reason="unknown-zone", zone=zone_id)
        notify("ویندوز این منطقهٔ زمانی را نمی‌شناسد:\n" + zone_id, "error", en="Windows does not know this zone: %s" % _clean(zone_id))
        return 2
    before = current_zone()
    if before == zone_id:
        log("set-result", result="already", zone=zone_id)
        notify("منطقهٔ زمانی سیستم از قبل روی همین مقدار است:\n" + zone_id, en="already set to: %s - nothing to do" % zone_id)
        return 0
    if DRY_RUN:
        print('[dry-run] would run: tzutil /s "%s"   (now: %s)' % (zone_id, before))
        return 0
    log("set", zone=zone_id, tz=tz_name, before=before, elevated=elevated)
    if CONFIRM and not ask("منطقهٔ زمانی سیستم از «%s» به «%s» تغییر کند؟" % (before, zone_id)):
        log("set-result", result="declined")
        return 1
    if set_zone(zone_id):
        after = current_zone()
        log("set-result", result="changed", before=before, after=after)
        msg = "منطقهٔ زمانی سیستم تغییر کرد:\n%s  ←  %s" % (before, after)
        if tz_name:
            msg += "\n(منطقهٔ IP: %s)" % tz_name
        if auto_zone_is_on():
            msg += "\n\nتوجه: گزینهٔ «Set time zone automatically» روشن است و ویندوز ممکن است دوباره آن را برگرداند."
        notify(msg, "warn" if "توجه" in msg else "info")
        return 0
    if not elevated and os.name == "nt" and relaunch_elevated(args or [zone_id]):
        log("set-result", result="needs-admin", note="relaunched elevated")
        return 0                              # the elevated copy will report the result
    log("set-result", result="failed")
    notify("تغییر انجام نشد. برنامه را با دسترسی ادمین اجرا کن.", "error")
    return 1


# ---------------------------------------------------------------- install / uninstall
def install():
    if os.name != "nt":
        print("The link handler is for Windows only.")
        return 1
    import winreg
    exe = sys.executable
    pyw = os.path.join(os.path.dirname(exe), "pythonw.exe")      # no console window
    if os.path.basename(exe).lower() == "python.exe" and os.path.exists(pyw):
        exe = pyw
    command = '"%s" "%s" "%%1"' % (exe, os.path.abspath(__file__))
    base = r"Software\Classes\%s" % PROTOCOL
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, base) as k:
        winreg.SetValueEx(k, "", 0, winreg.REG_SZ, "URL:TZ Sync")
        winreg.SetValueEx(k, "URL Protocol", 0, winreg.REG_SZ, "")
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, base + r"\shell\open\command") as k:
        winreg.SetValueEx(k, "", 0, winreg.REG_SZ, command)
    log("install", handler=command)
    print("Installed for the current user.")
    print("  handler: " + command)
    print("Do not move this file; if you do, run --install again.")
    print("Now click the button on speed-test.html (tick 'Always allow' in Chrome's prompt).")
    return 0


def uninstall():
    if os.name != "nt":
        return 1
    import winreg
    base = r"Software\Classes\%s" % PROTOCOL
    for sub in (r"\shell\open\command", r"\shell\open", r"\shell", ""):
        try:
            winreg.DeleteKey(winreg.HKEY_CURRENT_USER, base + sub)
        except FileNotFoundError:
            pass
    log("uninstall")
    print("Removed.")
    return 0


# ---------------------------------------------------------------- health check
def registered_command():
    """The command registered for tzsync:// (current user), or None."""
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Classes\%s\shell\open\command" % PROTOCOL) as k:
            return winreg.QueryValueEx(k, "")[0]
    except Exception:
        return None


def is_admin():
    try:
        import ctypes
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:
        return False


def check():
    """Read-only health report. Exit code 0 = fine, 1 = something needs attention."""
    print("tz_sync %s" % VERSION)
    print("  python : %s (%s)" % (sys.version.split()[0], sys.executable))
    print("  script : %s" % os.path.abspath(__file__))
    if os.name != "nt":
        print("  [!!] This is not Windows: tzutil and the tzsync:// link handler exist only on Windows.")
        return 1
    problems = []

    def line(tag, text):
        print("  [%s] %s" % (tag, text))

    zones, cur = list_zones(), current_zone()
    if zones and cur:
        line("OK", "tzutil works: %d zones, current = %s" % (len(zones), cur))
    else:
        line("!!", "tzutil gave no answer")
        problems.append("tzutil")

    cmd = registered_command()
    if not cmd:
        line("!!", "link handler is NOT installed -> run: python tz_sync.py --install")
        problems.append("handler-missing")
    else:
        exe = (cmd.split('"') + ["", ""])[1]                    # first quoted part = the interpreter
        if os.path.abspath(__file__).lower() not in cmd.lower():
            line("!!", "link handler points to ANOTHER copy of the script:\n         %s\n         -> run --install from this file" % cmd)
            problems.append("handler-other-copy")
        elif not os.path.exists(exe):
            line("!!", "link handler points to a missing interpreter: %s -> run --install again" % exe)
            problems.append("handler-interpreter")
        else:
            line("OK", "link handler is installed: " + cmd)

    try:
        import ctypes
        INPUT, _ = _input_type()
        want = 40 if ctypes.sizeof(ctypes.c_void_p) == 8 else 28
        if ctypes.sizeof(INPUT) == want:
            line("OK", "keyboard input structure has the right size (%d)" % want)
        else:
            line("!!", "keyboard input structure size is %d, expected %d" % (ctypes.sizeof(INPUT), want))
            problems.append("keyboard-struct")
    except Exception as e:
        line("!!", "keyboard input check failed: %s" % e)
        problems.append("keyboard-struct")

    line("..", "running as administrator: %s (not required; Windows asks only if tzutil is refused)" % ("yes" if is_admin() else "no"))
    start = _auto_zone_start()
    line("..", "'Set time zone automatically': %s" % ("unknown (cannot read the setting)" if start is None else
         "ON - Windows may switch the zone back; turn it off in Settings" if start != 4 else "OFF"))
    path = log_path()
    try:
        with open(path, encoding="ascii", errors="replace") as f:
            line("..", "log: %s (%d lines)" % (path, len(f.read().splitlines())))
    except OSError:
        line("..", "log: %s (nothing logged yet)" % path)
    print("Result: " + ("everything looks fine." if not problems else "%d problem(s): %s" % (len(problems), ", ".join(problems))))
    return 0 if not problems else 1


# ---------------------------------------------------------------- entry point
def main(argv):
    global DRY_RUN
    args = argv[1:]
    elevated = "--elevated" in args
    DRY_RUN = "--dry-run" in args
    args = [a for a in args if a not in ("--elevated", "--dry-run")]
    if not args or args[0] in ("-h", "--help"):
        print(__doc__)
        return 0
    first = args[0]
    if first == "--version":
        print("tz_sync " + VERSION)
        return 0
    if first == "--check":
        return check()
    if first == "--log":
        return show_log()
    if first == "--install":
        return install()
    if first == "--uninstall":
        return uninstall()
    if first == "--list":
        print("\n".join(list_zones()))
        return 0
    if first.lower().startswith(PROTOCOL + ":"):
        log("link", url=first)
        try:
            action, p = parse_link(first)
        except ValueError:
            log("link-rejected", url=first)
            notify("لینک نامعتبر است.", "error", en="unsupported link: %s" % _clean(first))
            return 2
        if action == "open":
            return open_page(p.get("page"))
        return apply(p.get("win", ""), p.get("tz", ""), args, elevated)
    return apply(first, "", args, elevated)


if __name__ == "__main__":
    sys.exit(main(sys.argv))
