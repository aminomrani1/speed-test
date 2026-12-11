import os, tempfile; os.environ["LOCALAPPDATA"] = tempfile.mkdtemp()
import importlib.util, types
spec = importlib.util.spec_from_file_location("tz_sync", "/mnt/user-data/outputs/tz_sync.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

SAMPLE = """(UTC-12:00) International Date Line West
Dateline Standard Time

(UTC-05:00) Eastern Time (US & Canada)
Eastern Standard Time

(UTC+03:30) Tehran
Iran Standard Time

(UTC+05:30) Chennai, Kolkata, Mumbai, New Delhi
India Standard Time

(UTC-06:00) Central America
Central America Standard Time

(UTC-06:00) Guadalajara, Mexico City, Monterrey
Central Standard Time (Mexico)
""".encode()

state = {"cur": "Iran Standard Time", "set_ok": True, "calls": []}
class R:
    def __init__(s, out=b"", rc=0): s.stdout, s.returncode = out, rc
def fake_run(args):
    state["calls"].append(args)
    if args[:2] == ["tzutil", "/l"]: return R(SAMPLE)
    if args[:2] == ["tzutil", "/g"]: return R(state["cur"].encode())
    if args[:2] == ["tzutil", "/s"]:
        if state["set_ok"]: state["cur"] = args[2]; return R(b"", 0)
        return R(b"", 1)
    raise AssertionError(args)
m._run = fake_run
msgs = []
m.notify = lambda t, k="info", en=None: msgs.append((k, t))
reloc = []
m.relaunch_elevated = lambda a: reloc.append(a) or True
m.auto_zone_is_on = lambda: False

def reset(cur="Iran Standard Time", ok=True):
    state.update(cur=cur, set_ok=ok, calls=[]); msgs.clear(); reloc.clear()

# 1) link parsing
for u, expect in [
    ("tzsync://set?win=Eastern%20Standard%20Time&tz=America%2FNew_York&utc=-300", {"win": "Eastern Standard Time", "tz": "America/New_York", "utc": "-300"}),
    ("tzsync://set/?win=Iran%20Standard%20Time", {"win": "Iran Standard Time"}),
    ("TZSYNC://SET?win=X", {"win": "X"}),
]:
    assert m.parse_link(u) == ("set", expect), (u, m.parse_link(u))
assert m.parse_link("tzsync://open?page=chrome-location") == ("open", {"page": "chrome-location"})
for bad in ["http://set?win=X", "tzsync://evil?win=X", "tzsync:set?win=X", "file:///c:/x"]:
    try: m.parse_link(bad); raise SystemExit("should reject " + bad)
    except ValueError: pass
print("link parsing ok")

# 2) tzutil /l parsing keeps only IDs
z = m.list_zones(); assert z == ["Dateline Standard Time","Eastern Standard Time","Iran Standard Time","India Standard Time","Central America Standard Time","Central Standard Time (Mexico)"], z
print("zone list ok:", len(z))

# 3) normal change
reset(); rc = m.main(["tz_sync.py", "tzsync://set?win=Eastern%20Standard%20Time&tz=America%2FNew_York&utc=-300"])
assert rc == 0 and state["cur"] == "Eastern Standard Time" and msgs[-1][0] == "info", (rc, msgs)
assert ["tzutil","/s","Eastern Standard Time"] in state["calls"]
print("change ok ->", msgs[-1][1].replace("\n", " | "))

# 4) already set
reset(cur="Eastern Standard Time"); rc = m.main(["x", "tzsync://set?win=Eastern%20Standard%20Time"])
assert rc == 0 and not any(c[:2] == ["tzutil","/s"] for c in state["calls"]); print("already-set ok")

# 5) unknown / unsafe ids never reach tzutil /s
for bad in ["Mars Standard Time", 'Eastern Standard Time" & calc', "..\\..\\x", "", "A"*70]:
    reset(); rc = m.apply(bad)
    assert rc == 2 and not any(c[:2] == ["tzutil","/s"] for c in state["calls"]), bad
print("rejects unknown/unsafe ids ok")

# 6) windows refuses -> elevated relaunch once, then error
m.os.name  # (platform is linux; force the nt branch for the logic test)
real = m.os.name
m.os.name = "nt"
try:
    reset(ok=False); rc = m.apply("Eastern Standard Time", args=["tzsync://set?win=Eastern%20Standard%20Time"])
    assert reloc == [["tzsync://set?win=Eastern%20Standard%20Time"]] and rc == 0, (reloc, rc)
    reset(ok=False); rc = m.apply("Eastern Standard Time", elevated=True)
    assert rc == 1 and not reloc and msgs[-1][0] == "error"
finally:
    m.os.name = real
print("elevation flow ok")

# 7) CLI direct + --elevated flag stripped
reset(); rc = m.main(["x", "Iran Standard Time", "--elevated"]); assert rc == 0
print("cli ok")

# 8) key events + open a whitelisted Chrome page in the foreground Chrome window
import ctypes
INPUT, KB = m._input_type()
assert ctypes.sizeof(INPUT) == (40 if ctypes.sizeof(ctypes.c_void_p) == 8 else 28), ctypes.sizeof(INPUT)
assert m.combo_events(m.VK_CONTROL, m.VK_T) == [(0x11, 0, 0), (0x54, 0, 0), (0x54, 0, 2), (0x11, 0, 2)]
assert m.text_events("a:") == [(0, 97, 4), (0, 97, 6), (0, 58, 4), (0, 58, 6)]
print("key events + INPUT struct size ok:", ctypes.sizeof(INPUT))

sent = []
m.send_events = lambda ev: sent.append(list(ev)) or True
m.time.sleep = lambda s: None
m.os.name = "nt"
URL = "chrome://settings/content/location"

def typed(batches):
    # rebuild the typed text from the unicode key-down events
    return "".join(chr(sc) for b in batches for (vk, sc, fl) in b if fl == 4)

try:
    # Chrome in front: Ctrl+T, Ctrl+L, type the URL, Enter - nothing else
    sent.clear(); reset(); m.foreground_is_chrome = lambda: True
    assert m.main(["x", "tzsync://open?page=chrome-location"]) == 0
    assert sent[0] == m.combo_events(m.VK_CONTROL, m.VK_T) and sent[1] == m.combo_events(m.VK_CONTROL, m.VK_L)
    assert typed(sent) == URL and sent[-1] == m.combo_events(m.VK_RETURN) and len(sent) == 4, sent
    print("Chrome in front -> Ctrl+T, Ctrl+L, typed URL, Enter ok")

    # Chrome comes to the front after a moment
    sent.clear(); reset(); polls = iter([False, False, True]); m.foreground_is_chrome = lambda: next(polls)
    assert m.open_page("chrome-location") == 0 and typed(sent) == URL
    print("waits for Chrome to come to the front ok")

    # something else in front (e.g. CMD): never type into it; copy instead
    sent.clear(); reset(); m.foreground_is_chrome = lambda: False; m.FOCUS_WAIT = 0
    copied = []; m.copy_text = lambda tx: copied.append(tx) or True
    assert m.open_page("chrome-location") == 1 and not sent and copied == [URL] and msgs[-1][0] == "warn" and URL in msgs[-1][1]
    print("other window in front -> nothing typed, URL copied ok")

    # only whitelisted keys
    for bad in ["", "evil", "https://example.com", "chrome://flags"]:
        sent.clear(); reset(); m.foreground_is_chrome = lambda: True
        assert m.open_page(bad) == 2 and not sent and msgs[-1][0] == "error", bad
    print("non-whitelisted pages rejected ok")
finally:
    m.os.name = "posix"

# the set action still works through the same entry point
reset(); rc = m.main(["x", "tzsync://set?win=Eastern%20Standard%20Time&tz=America%2FNew_York"]); assert rc == 0 and state["cur"] == "Eastern Standard Time"
print("set action still ok")
