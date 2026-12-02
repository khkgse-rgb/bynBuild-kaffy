"""FREE FIRE ID SEARCH - isolated Flask blueprint. No official Garena public API exists, so the
data source is a provider YOU configure (URL template with {uid}/{region}). Nothing is invented:
only fields the provider returns are shown. Never asks for player passwords/login data."""
import re, json, socket, sqlite3, ipaddress, urllib.request, urllib.error, urllib.parse
from flask import Blueprint, jsonify, request

bp = Blueprint("ff", __name__, url_prefix="/api/ff")
DB = __import__("os").path.join(__import__("os").path.dirname(__import__("os").path.abspath(__file__)), "kader.db")
REGIONS = ["AUTO", "IND", "ID", "BR", "SG", "TH", "VN", "BD", "PK", "TW", "ME", "RU", "CIS", "EU", "NA", "SAC", "US"]

def _db():
    c = sqlite3.connect(DB)
    c.execute("CREATE TABLE IF NOT EXISTS ff_config(k TEXT PRIMARY KEY, v TEXT)")
    return c

def cfg(k, d=""):
    c = _db(); r = c.execute("SELECT v FROM ff_config WHERE k=?", (k,)).fetchone(); c.close()
    return r[0] if r else d

@bp.get("/config")
def get_cfg():
    return jsonify(url=cfg("url"), auth=cfg("auth", "header"), has_key=bool(cfg("key")), regions=REGIONS)

@bp.post("/config")
def set_cfg():
    j = request.json or {}; url = j.get("url", "").strip()
    if url and (not url.startswith("https://") or "{uid}" not in url):
        return jsonify(error="bad_url"), 400
    c = _db()
    for k in ("url", "auth", "key"):
        if k in j and (k != "key" or j[k]): c.execute("REPLACE INTO ff_config VALUES(?,?)", (k, str(j[k]).strip()))
    c.commit(); c.close(); return jsonify(ok=True)

def find(o, names):
    if isinstance(o, dict):
        for k, v in o.items():
            if k.lower().replace("_", "") in names and v not in (None, "", [], {}): return v
        for v in o.values():
            r = find(v, names)
            if r is not None: return r
    elif isinstance(o, list):
        for v in o:
            r = find(v, names)
            if r is not None: return r

def url_ok(v): return isinstance(v, str) and v.startswith("https://")

def items(v):
    out = []
    for x in (v if isinstance(v, list) else [v] if v else []):
        if isinstance(x, dict):
            n = find(x, {"name", "itemname", "title", "id", "itemid"}); im = find(x, {"image", "icon", "img", "imageurl", "iconurl"})
            out.append({"name": str(n) if n is not None else "?", "image": im if url_ok(im) else None})
        else: out.append({"name": str(x), "image": None})
    return out[:40]

def normalize(d, uid):
    g = lambda *n: find(d, set(n))
    rank = g("rank", "brrank", "rankname", "rankedtier", "tier")
    stats = g("stats", "statistics", "career", "brcareer")
    flat = {}
    if isinstance(stats, dict):
        for k, v in stats.items():
            if isinstance(v, (int, float, str)): flat[k] = v
            elif isinstance(v, dict):
                for k2, v2 in v.items():
                    if isinstance(v2, (int, float, str)): flat[f"{k} {k2}"] = v2
    av, bn = g("avatar", "avatarurl", "headpic", "icon"), g("banner", "bannerurl")
    res = {"nickname": g("nickname", "name", "playername", "accountname"), "uid": str(g("accountid", "uid", "playerid") or uid),
           "level": g("level", "accountlevel"), "region": g("region", "server"),
           "avatar": av if url_ok(av) else None, "banner": bn if url_ok(bn) else None,
           "rank": json.dumps(rank, ensure_ascii=False) if isinstance(rank, (dict, list)) else rank,
           "skins": items(g("skins", "outfits", "clothes", "equippedoutfit")),
           "characters": items(g("characters", "character", "equippedcharacters")), "stats": flat}
    return {k: v for k, v in res.items() if v not in (None, "", [], {})}

def public_host(host):
    try:
        return not any((lambda a: a.is_private or a.is_loopback or a.is_link_local)(ipaddress.ip_address(i[4][0]))
                       for i in socket.getaddrinfo(host, 443))
    except Exception: return False

@bp.post("/search")
def search():
    j = request.json or {}; uid = str(j.get("uid", "")).strip(); region = str(j.get("region", "AUTO")).upper()
    if not re.fullmatch(r"\d{6,12}", uid): return jsonify(error="invalid_id"), 400
    if region not in REGIONS: return jsonify(error="invalid_region"), 400
    tpl = cfg("url")
    if not tpl: return jsonify(error="no_provider"), 200
    url = tpl.replace("{uid}", uid).replace("{region}", "" if region == "AUTO" else region)
    host = urllib.parse.urlparse(url).hostname or ""
    if not public_host(host): return jsonify(error="unsafe_host"), 400
    h, key, mode = {"User-Agent": "KaderOS/1.0", "Accept": "application/json"}, cfg("key"), cfg("auth", "header")
    if key and mode == "header": h["X-API-Key"] = key
    elif key and mode == "bearer": h["Authorization"] = "Bearer " + key
    elif key: url += ("&" if "?" in url else "?") + "key=" + urllib.parse.quote(key)
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=15) as r:
            data = json.loads(r.read(2_000_000))
    except urllib.error.HTTPError as e:
        return jsonify(error={404: "not_found", 401: "auth", 403: "auth", 429: "rate"}.get(e.code, "unavailable"))
    except json.JSONDecodeError: return jsonify(error="bad_response")
    except Exception: return jsonify(error="unavailable")
    if isinstance(data, dict) and str(data.get("status", "")).lower() in ("error", "fail", "failed", "false", "not_found"):
        return jsonify(error="not_found")
    p = normalize(data, uid)
    if not p.get("nickname") and not p.get("level"): return jsonify(error="not_found")
    return jsonify(player=p)
