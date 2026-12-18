"""Mazlo contact form + admin API.

POST /            contact form: validate, store in DynamoDB, email a notification via SES
POST /admin/login {username, password} -> {token}  (12h signed token)
GET  /admin/leads Authorization: Bearer <token> -> {leads: [...]}
"""
import base64, hashlib, hmac, json, os, re, time, uuid
import boto3
from decimal import Decimal

TABLE = boto3.resource("dynamodb").Table(os.environ["TABLE"])
SES = boto3.client("ses")
NOTIFY = os.environ["NOTIFY_EMAIL"]
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
LIMITS = {"name": 120, "email": 200, "phone": 40, "business": 160, "trade": 60, "message": 3000}


def reply(code, body):
    return {"statusCode": code, "headers": {"Content-Type": "application/json"}, "body": json.dumps(body)}


ADMIN_USER = os.environ.get("ADMIN_USER", "")
ADMIN_HASH = os.environ.get("ADMIN_PASS_HASH", "")  # "salt_hex:pbkdf2_sha256_hex", 200k iterations
SECRET = os.environ.get("TOKEN_SECRET", "").encode()
TOKEN_TTL = 12 * 3600


def sign(payload):
    return hmac.new(SECRET, payload.encode(), hashlib.sha256).hexdigest()


def check_password(user, pw):
    if not (ADMIN_USER and ADMIN_HASH and SECRET):
        return False
    salt, digest = ADMIN_HASH.split(":")
    got = hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), 200_000).hex()
    return hmac.compare_digest(user, ADMIN_USER) & hmac.compare_digest(got, digest)


def valid_token(event):
    auth = (event.get("headers") or {}).get("authorization", "")
    if not auth.startswith("Bearer "):
        return False
    try:
        exp, sig = auth[7:].split(".")
        return hmac.compare_digest(sig, sign(exp)) and int(exp) > time.time()
    except ValueError:
        return False


def admin(event, path, method):
    if path == "/admin/login" and method == "POST":
        try:
            d = json.loads(event.get("body") or "{}")
        except ValueError:
            d = {}
        if not check_password(str(d.get("username", "")), str(d.get("password", ""))):
            time.sleep(1)
            return reply(401, {"error": "Wrong username or password."})
        exp = str(int(time.time()) + TOKEN_TTL)
        return reply(200, {"token": f"{exp}.{sign(exp)}"})
    if path == "/admin/leads" and method == "GET":
        if not valid_token(event):
            return reply(401, {"error": "Please log in again."})
        items, kw = [], {}
        while True:
            page = TABLE.scan(**kw)
            items += page["Items"]
            if "LastEvaluatedKey" not in page:
                break
            kw["ExclusiveStartKey"] = page["LastEvaluatedKey"]
        items = [{k: int(v) if isinstance(v, Decimal) else v for k, v in i.items()} for i in items]
        items.sort(key=lambda i: i.get("created", 0), reverse=True)
        return reply(200, {"leads": items})
    return reply(404, {"error": "Not found."})


def handler(event, _ctx):
    http = event.get("requestContext", {}).get("http", {})
    path, method = http.get("path", "/"), http.get("method", "POST")
    if path.startswith("/admin"):
        return admin(event, path, method)
    try:
        data = json.loads(event.get("body") or "{}")
    except ValueError:
        return reply(400, {"error": "Invalid request."})
    if data.get("website"):  # honeypot: bots fill hidden fields
        return reply(200, {"ok": True})
    f = {k: str(data.get(k, "")).strip()[:n] for k, n in LIMITS.items()}
    if not f["name"] or not (f["email"] or f["phone"]):
        return reply(400, {"error": "Please add your name and an email or phone number."})
    if f["email"] and not EMAIL_RE.match(f["email"]):
        return reply(400, {"error": "That email address doesn't look right."})

    sms_optin = data.get("sms_optin") is True and bool(f["phone"])  # explicit consent; checkbox is unchecked by default
    item = {"id": str(uuid.uuid4()), "created": int(time.time()),
            "ip": event.get("requestContext", {}).get("http", {}).get("sourceIp", ""),
            "sms_optin": sms_optin, **f}
    TABLE.put_item(Item=item)

    lines = "\n".join(f"{k.title()}: {v or '-'}" for k, v in f.items()) + f"\nSms opt-in: {'YES' if sms_optin else 'no'}"
    try:
        SES.send_email(
            Source=NOTIFY, Destination={"ToAddresses": [NOTIFY]},
            ReplyToAddresses=[f["email"]] if f["email"] else [],
            Message={"Subject": {"Data": f"New Mazlo lead: {f['name']} ({f['business'] or f['trade'] or 'contact form'})"},
                     "Body": {"Text": {"Data": lines}}})
    except Exception as e:  # lead is already saved; don't fail the visitor
        print("SES error:", e)
    return reply(200, {"ok": True})
