"""KADER OS ULTIMATE - Flask backend. Run: python app.py  ->  http://localhost:5000"""
import os, re, sqlite3, socket, shlex, subprocess, json, time, shutil, ipaddress, urllib.request
from concurrent.futures import ThreadPoolExecutor
from flask import Flask, jsonify, request, g, send_file, send_from_directory
try:
    import psutil
except ImportError:
    psutil = None

BASE = os.path.dirname(os.path.abspath(__file__))
DB = os.path.join(BASE, "kader.db")
ROOT = os.path.join(BASE, "storage")
LOGS = os.path.join(BASE, "logs")
for d in (ROOT, LOGS): os.makedirs(d, exist_ok=True)
app = Flask(__name__, static_folder="static", static_url_path="")
PROCS = {}
from freefire import bp as ff_bp
app.register_blueprint(ff_bp)

def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB); g.db.row_factory = sqlite3.Row
    return g.db

@app.teardown_appcontext
def _close(_):
    c = g.pop("db", None)
    if c: c.close()

def init():
    c = sqlite3.connect(DB)
    c.executescript("""
    CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, role TEXT, text TEXT, ts REAL);
    CREATE TABLE IF NOT EXISTS servers(id INTEGER PRIMARY KEY, name TEXT, cmd TEXT, cwd TEXT);
    CREATE TABLE IF NOT EXISTS scores(id INTEGER PRIMARY KEY, game TEXT, score INTEGER, ts REAL);""")
    c.commit(); c.close()

def setting(k, d=""):
    r = db().execute("SELECT v FROM settings WHERE k=?", (k,)).fetchone()
    return r["v"] if r else d

@app.get("/")
def index(): return send_from_directory("static", "index.html")

# ---------- Settings ----------
@app.get("/api/settings")
def get_settings():
    key = setting("api_key")
    return jsonify(lang=setting("lang", "ar"), has_key=bool(key), model=setting("model", "claude-sonnet-4-6"))

@app.post("/api/settings")
def set_settings():
    for k, v in (request.json or {}).items():
        if k in ("lang", "api_key", "model"):
            db().execute("REPLACE INTO settings VALUES(?,?)", (k, str(v)))
    db().commit(); return jsonify(ok=True)

# ---------- AI CORE ----------
@app.get("/api/chat")
def chat_history():
    return jsonify([dict(r) for r in db().execute("SELECT role,text FROM chat ORDER BY id DESC LIMIT 50")][::-1])

@app.delete("/api/chat")
def chat_clear():
    db().execute("DELETE FROM chat"); db().commit(); return jsonify(ok=True)

@app.post("/api/chat")
def chat():
    text = (request.json or {}).get("text", "").strip()
    if not text: return jsonify(error="empty"), 400
    key = setting("api_key")
    if not key:
        return jsonify(error="no_key", message="AI requires an Anthropic API key (Settings) and internet access.\nيتطلب الذكاء الاصطناعي مفتاح Anthropic API (من الإعدادات) واتصالاً بالإنترنت."), 200
    db().execute("INSERT INTO chat(role,text,ts) VALUES('user',?,?)", (text, time.time()))
    hist = [dict(r) for r in db().execute("SELECT role,text FROM chat ORDER BY id DESC LIMIT 12")][::-1]
    body = json.dumps({"model": setting("model", "claude-sonnet-4-6"), "max_tokens": 1000,
        "system": "You are KADER AI, the assistant inside KADER OS. Reply in the user's language, concisely.",
        "messages": [{"role": h["role"], "content": h["text"]} for h in hist]}).encode()
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", body, {
        "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            out = json.load(r)
        reply = "".join(b.get("text", "") for b in out.get("content", []))
    except Exception as e:
        return jsonify(error="api", message=f"AI request failed / فشل الطلب: {e}")
    db().execute("INSERT INTO chat(role,text,ts) VALUES('assistant',?,?)", (reply, time.time())); db().commit()
    return jsonify(reply=reply)

# ---------- NETWORK RADAR ----------
def local_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try: s.connect(("10.255.255.255", 1)); return s.getsockname()[0]
    except Exception: return "127.0.0.1"
    finally: s.close()

def probe(ip):
    for p in (80, 443, 22, 53, 8080, 5353):
        try:
            socket.create_connection((ip, p), 0.25).close(); return
        except Exception: pass

def arp():
    rows = []
    try:
        for ln in open("/proc/net/arp").read().splitlines()[1:]:
            f = ln.split()
            if len(f) >= 6 and f[2] != "0x0" and f[3] != "00:00:00:00:00:00":
                rows.append({"ip": f[0], "mac": f[3], "iface": f[5]})
    except Exception: pass
    return rows

@app.get("/api/network")
def network():
    ip = local_ip(); info = {"local_ip": ip, "hostname": socket.gethostname()}
    if request.args.get("scan") and ip != "127.0.0.1":
        net = ipaddress.ip_network(ip + "/24", strict=False)
        with ThreadPoolExecutor(64) as ex: list(ex.map(probe, [str(h) for h in net.hosts()]))
    devs = arp()
    for d in devs:
        try: d["name"] = socket.gethostbyaddr(d["ip"])[0]
        except Exception: d["name"] = "-"
    info["devices"] = devs
    if not devs: info["note"] = "no_arp"
    return jsonify(info)

# ---------- SERVER CONTROL ----------
def running(sid):
    p = PROCS.get(sid); return bool(p and p.poll() is None)

@app.get("/api/servers")
def servers():
    return jsonify([{**dict(r), "running": running(r["id"])} for r in db().execute("SELECT * FROM servers")])

@app.post("/api/servers")
def server_add():
    j = request.json or {}
    if not j.get("name") or not j.get("cmd"): return jsonify(error="missing"), 400
    db().execute("INSERT INTO servers(name,cmd,cwd) VALUES(?,?,?)", (j["name"], j["cmd"], j.get("cwd", ""))); db().commit()
    return jsonify(ok=True)

@app.post("/api/servers/<int:sid>/<act>")
def server_act(sid, act):
    r = db().execute("SELECT * FROM servers WHERE id=?", (sid,)).fetchone()
    if not r: return jsonify(error="not_found"), 404
    if act == "start":
        if running(sid): return jsonify(ok=True)
        try:
            log = open(os.path.join(LOGS, f"{sid}.log"), "ab")
            PROCS[sid] = subprocess.Popen(shlex.split(r["cmd"]), cwd=r["cwd"] or ROOT, stdout=log, stderr=log)
        except Exception as e: return jsonify(error=str(e)), 400
    elif act == "stop":
        if running(sid):
            PROCS[sid].terminate()
            try: PROCS[sid].wait(5)
            except Exception: PROCS[sid].kill()
    elif act == "logs":
        p = os.path.join(LOGS, f"{sid}.log")
        return jsonify(log=open(p, errors="replace").read()[-4000:] if os.path.exists(p) else "")
    elif act == "delete":
        if running(sid): PROCS[sid].terminate()
        db().execute("DELETE FROM servers WHERE id=?", (sid,)); db().commit()
    return jsonify(ok=True)

# ---------- FILE MANAGER (sandboxed to ./storage) ----------
def safe(rel):
    p = os.path.realpath(os.path.join(ROOT, (rel or "").lstrip("/")))
    if p != os.path.realpath(ROOT) and not p.startswith(os.path.realpath(ROOT) + os.sep): raise ValueError("outside")
    return p

@app.get("/api/files")
def files():
    try:
        p = safe(request.args.get("path", ""))
        items = [{"name": n, "dir": os.path.isdir(os.path.join(p, n)),
                  "size": os.path.getsize(os.path.join(p, n))} for n in sorted(os.listdir(p))]
        return jsonify(items=items)
    except Exception as e: return jsonify(error=str(e)), 400

@app.post("/api/files/<act>")
def file_act(act):
    try:
        j = request.form if act == "upload" else (request.json or {})
        base = safe(j.get("path", ""))
        if act == "mkdir": os.makedirs(os.path.join(base, os.path.basename(j["name"])), exist_ok=True)
        elif act == "upload":
            for f in request.files.getlist("file"): f.save(os.path.join(base, os.path.basename(f.filename)))
        elif act == "delete":
            t = safe(os.path.join(j.get("path", ""), j["name"]))
            shutil.rmtree(t) if os.path.isdir(t) else os.remove(t)
        elif act == "read":
            return jsonify(text=open(safe(os.path.join(j.get("path", ""), j["name"])), errors="replace").read(200000))
        elif act == "write":
            open(os.path.join(base, os.path.basename(j["name"])), "w").write(j.get("text", ""))
        return jsonify(ok=True)
    except Exception as e: return jsonify(error=str(e)), 400

@app.get("/api/files/download")
def download():
    try: return send_file(safe(request.args.get("path", "")), as_attachment=True)
    except Exception as e: return jsonify(error=str(e)), 400

# ---------- DEVICE MONITOR ----------
def meminfo():
    m = {}
    for ln in open("/proc/meminfo"):
        k, v = ln.split(":"); m[k] = int(v.split()[0]) * 1024
    return m["MemTotal"], m["MemTotal"] - m.get("MemAvailable", 0)

@app.get("/api/monitor")
def monitor():
    out = {"time": time.time(), "cpu_count": os.cpu_count()}
    try:
        if psutil:
            vm = psutil.virtual_memory(); out.update(cpu=psutil.cpu_percent(0.2), mem_total=vm.total, mem_used=vm.used)
            b = psutil.sensors_battery() if hasattr(psutil, "sensors_battery") else None
            if b: out["battery"] = {"percent": b.percent, "charging": b.power_plugged}
        else:
            t, u = meminfo(); out.update(mem_total=t, mem_used=u, cpu=min(100, os.getloadavg()[0] / (os.cpu_count() or 1) * 100))
        du = shutil.disk_usage(ROOT); out.update(disk_total=du.total, disk_used=du.used)
    except Exception as e: out["error"] = str(e)
    return jsonify(out)

# ---------- SECURITY CENTER ----------
RISKY = {21: "FTP", 23: "Telnet", 445: "SMB", 3389: "RDP", 5900: "VNC", 3306: "MySQL", 6379: "Redis", 27017: "MongoDB", 8080: "HTTP-alt", 22: "SSH", 80: "HTTP", 443: "HTTPS"}

def check(a):
    ip, p = a
    try: socket.create_connection((ip, p), 0.4).close(); return p
    except Exception: return None

@app.post("/api/security/scan")
def sec_scan():
    target = (request.json or {}).get("target") or local_ip()
    try: ok = ipaddress.ip_address(target).is_private
    except ValueError: ok = False
    if not ok: return jsonify(error="private_only"), 400
    with ThreadPoolExecutor(32) as ex: found = [p for p in ex.map(check, [(target, p) for p in RISKY]) if p]
    high = {21, 23, 445, 3389, 5900, 3306, 6379, 27017}
    return jsonify(target=target, open=[{"port": p, "service": RISKY[p], "risk": "high" if p in high else "info"} for p in found],
        score=max(0, 100 - 25 * len([p for p in found if p in high]) - 5 * len([p for p in found if p not in high])))

# ---------- GAME CENTER ----------
@app.get("/api/scores")
def scores():
    return jsonify([dict(r) for r in db().execute("SELECT game,MAX(score) best,COUNT(*) plays FROM scores GROUP BY game")])

@app.post("/api/scores")
def score_add():
    j = request.json or {}
    db().execute("INSERT INTO scores(game,score,ts) VALUES(?,?,?)", (j.get("game", "snake"), int(j.get("score", 0)), time.time())); db().commit()
    return jsonify(ok=True)

if __name__ == "__main__":
    init(); app.run(host="0.0.0.0", port=5000)
