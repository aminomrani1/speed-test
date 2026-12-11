import importlib.util, sys, types
spec = importlib.util.spec_from_file_location("tz_sync", "/mnt/user-data/outputs/tz_sync.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
log = []
class Key:
    def __init__(s, path): s.path = path
    def __enter__(s): return s
    def __exit__(s, *a): pass
fake = types.SimpleNamespace(HKEY_CURRENT_USER="HKCU", REG_SZ=1,
    CreateKey=lambda root, path: Key(path),
    SetValueEx=lambda k, name, _r, typ, val: log.append(("set", k.path, name, val)),
    DeleteKey=lambda root, path: log.append(("del", path)))
sys.modules["winreg"] = fake
m.os.name = "nt"
m.sys.executable = r"C:\Python312\python.exe"
m.os.path.exists = lambda p: p.endswith("pythonw.exe")
m.os.path.dirname = lambda p: p.rsplit("\\", 1)[0]
m.os.path.join = lambda a, b: a + "\\" + b
m.os.path.basename = lambda p: p.rsplit("\\", 1)[-1]
m.os.path.abspath = lambda p: r"C:\Tools\tz_sync.py"
m.install()
for l in log: print(l)
log.clear(); m.uninstall()
print([l[1] for l in log])
