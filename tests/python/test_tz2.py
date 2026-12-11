import ctypes, ctypes.wintypes  # import before pretending to be Windows (ctypes checks os.name at import)
import importlib.util, os, sys, tempfile, types, io, contextlib, re
tmp = tempfile.mkdtemp(); os.environ["LOCALAPPDATA"] = tmp
spec = importlib.util.spec_from_file_location("tz_sync", "/mnt/user-data/outputs/tz_sync.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

def run(argv):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf): rc = m.main(["tz_sync.py"] + argv)
    return rc, buf.getvalue()
def logtext():
    try: return open(m.log_path(), encoding="ascii").read()
    except OSError: return ""

# ---- fakes for tzutil ----
state = {"cur": "Iran Standard Time", "calls": [], "ok": True}
ZONES = ["Eastern Standard Time", "Iran Standard Time", "UTC"]
class R:
    def __init__(s, out=b"", rc=0): s.stdout, s.returncode = out, rc
def fake_run(a):
    state["calls"].append(a)
    if a[:2] == ["tzutil", "/l"]: return R(b"(UTC) x\n" + b"\n".join(z.encode() for z in ZONES))  # first line is a display line
    if a[:2] == ["tzutil", "/g"]: return R(state["cur"].encode())
    if a[:2] == ["tzutil", "/s"]:
        if state["ok"]: state["cur"] = a[2]; return R(b"", 0)
        return R(b"", 1)
m._run = fake_run
real_notify = m.notify
shown = []; m.notify = lambda t, k="info", en=None: shown.append((k, t, en))
m.auto_zone_is_on = lambda: False
sets = lambda: [c for c in state["calls"] if c[:2] == ["tzutil", "/s"]]

# 1) real action writes log lines (printable ASCII, one event per line)
rc = m.main(["x", "tzsync://set?win=Eastern%20Standard%20Time&tz=America%2FNew_York&utc=-300"])
t = logtext(); print(t, end="")
assert rc == 0 and "link  url=tzsync://set?win=Eastern%20Standard%20Time" in t and "set  zone=Eastern Standard Time" in t and "set-result  result=changed  before=Iran Standard Time  after=Eastern Standard Time" in t
assert all(len(l.split("  ")[0]) == 19 for l in t.splitlines())          # timestamps
print("log of a real change ok")

# 2) hostile link cannot forge lines or smuggle non-ASCII
before = len(logtext().splitlines())
evil = "tzsync://set?win=X%0A2099-01-01%2000:00:00%20set-result%20result=changed%20%D8%AA%D8%B3%D8%AA"
rc = m.main(["x", evil]); lines = logtext().splitlines()
assert rc == 2 and len(lines) == before + 2, (rc, len(lines) - before)    # link + set-rejected only
assert all(re.fullmatch(r"[\x20-\x7e]*", l) for l in lines)
assert not any(l.startswith("2099") for l in lines)
rc = m.main(["x", "tzsync://evil?x=1"]); assert rc == 2 and "link-rejected" in logtext()
print("hostile / unsupported links are logged safely ok")

# 3) log rotation keeps the newest half, on a line boundary
m.MAX_LOG = 3000
for i in range(120): m.log("filler", n=i, pad="x" * 40)
sz = os.path.getsize(m.log_path()); tail = logtext().splitlines()
assert sz <= 3000 + 200 and tail[-1].endswith("pad=" + "x" * 40) and tail[0].split("  ")[1].startswith("filler"), (sz, tail[0])
assert re.fullmatch(r"\d{4}-\d\d-\d\d \d\d:\d\d:\d\d  .*", tail[0])
print("log rotation ok ->", sz, "bytes,", len(tail), "lines")
m.MAX_LOG = 200000

# 4) --dry-run: set action changes nothing and logs nothing   (use the real notify: in dry-run it prints)
m.notify = real_notify
state["cur"] = "Iran Standard Time"; state["calls"].clear(); size0 = os.path.getsize(m.log_path())
rc, out = run(["--dry-run", "tzsync://set?win=Eastern%20Standard%20Time&tz=America%2FNew_York"])
assert rc == 0 and not sets() and state["cur"] == "Iran Standard Time" and os.path.getsize(m.log_path()) == size0
assert 'would run: tzutil /s "Eastern Standard Time"' in out and "Iran Standard Time" in out, out
rc, out = run(["Eastern Standard Time", "--dry-run"])           # flag position does not matter
assert rc == 0 and not sets() and "would run" in out
rc, out = run(["--dry-run", "Iran Standard Time"]); assert "nothing to do" in out and not sets()
rc, out = run(["--dry-run", "Mars Standard Time"]); assert rc == 2 and "does not know this zone" in out and not sets()
assert os.path.getsize(m.log_path()) == size0 and m.DRY_RUN is True
print("--dry-run (set) ok:", out.strip())

# 5) --dry-run for the Chrome page action: no keys, no clipboard
sent = []; m.send_events = lambda ev: sent.append(ev) or True; m.copy_text = lambda tx: sent.append("clip") or True
rc, out = run(["--dry-run", "tzsync://open?page=chrome-location"])
assert rc == 0 and not sent and "Ctrl+T" in out and "chrome://settings/content/location" in out, out
rc, out = run(["--dry-run", "tzsync://open?page=evil"]); assert rc == 2 and "page not allowed" in out and not sent
print("--dry-run (open) ok")
m.main(["x", "--version"])  # resets DRY_RUN
assert m.DRY_RUN is False

# 6) --check on a pretend Windows machine
m.os.name = "nt"
winreg_state = {"cmd": '"C:\\Python312\\pythonw.exe" "%s" "%%1"' % os.path.abspath(m.__file__)}
def reg_cmd(): return winreg_state["cmd"]
m.registered_command = reg_cmd; m.is_admin = lambda: False; m._auto_zone_start = lambda: 4
real_exists = m.os.path.exists
m.os.path.exists = lambda p: True if "pythonw.exe" in p else real_exists(p)
try:
    rc, out = run(["--check"]); print(out)
    assert rc == 0 and "[OK] tzutil works: 3 zones" in out and "link handler is installed" in out and "keyboard input structure has the right size" in out and "everything looks fine" in out
    winreg_state["cmd"] = None; rc, out = run(["--check"]); assert rc == 1 and "NOT installed" in out and "handler-missing" in out
    winreg_state["cmd"] = '"C:\\Python312\\pythonw.exe" "D:\\old\\tz_sync.py" "%1"'; rc, out = run(["--check"]); assert rc == 1 and "ANOTHER copy" in out
    winreg_state["cmd"] = '"C:\\Gone\\pythonw.exe" "%s" "%%1"' % os.path.abspath(m.__file__); m.os.path.exists = lambda p: False if "Gone" in p else real_exists(p)
    rc, out = run(["--check"]); assert rc == 1 and "missing interpreter" in out
    m.os.path.exists = lambda p: True if "pythonw.exe" in p else real_exists(p)
    winreg_state["cmd"] = '"C:\\Python312\\pythonw.exe" "%s" "%%1"' % os.path.abspath(m.__file__)
    m._auto_zone_start = lambda: 3; rc, out = run(["--check"]); assert "ON - Windows may switch" in out and rc == 0
    m._auto_zone_start = lambda: None; rc, out = run(["--check"]); assert "unknown" in out
    state["cur"] = ""; rc, out = run(["--check"]); assert rc == 1 and "tzutil gave no answer" in out
finally:
    m.os.name = "posix"; m.os.path.exists = real_exists
print("--check ok (healthy, handler missing / other copy / missing interpreter, auto-timezone states, tzutil silent)")

# 7) --log
rc, out = run(["--log"]); assert rc == 0 and m.log_path() in out and "lines, last" in out
os.remove(m.log_path()); rc, out = run(["--log"]); assert "(no log yet)" in out
print("--log ok")
