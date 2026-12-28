"""Shared by the seed scripts: arguments, the RequestInfo and the calls to MDMS / localization."""
import json
import os
import sys
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
TENANT_ID = "in"
APPLY = "--apply" in sys.argv


def check_arguments(allowed):
    unknown = [a for a in sys.argv[1:] if a not in allowed]
    if unknown:
        sys.exit(f"Unknown option(s): {', '.join(unknown)}. Allowed: {', '.join(allowed)}")


def request_info():
    token = os.environ.get("AUTH_TOKEN", "").strip()
    uuid = os.environ.get("USER_UUID", "").strip()
    if not token or not uuid:
        sys.exit("AUTH_TOKEN and USER_UUID are required - see the README")
    user = {"uuid": uuid, "tenantId": TENANT_ID, "type": "EMPLOYEE"}
    user_id = os.environ.get("USER_ID", "").strip()
    if user_id:
        user["id"] = int(user_id) if user_id.isdigit() else user_id
    return {"apiId": "Rainmaker", "authToken": token, "msgId": "seed-issue-types|en_IN", "userInfo": user}


def load_issue_types():
    with open(os.path.join(HERE, "issue_types.json"), encoding="utf-8") as f:
        return json.load(f)


def read(url, body):
    """A search. Stops the script when it fails: nothing can be decided without it."""
    ok, response = _post(url, body)
    if not ok:
        sys.exit("Stopped: a search failed, see above")
    return response or {}


def write(url, body):
    """A create / update / upsert; does nothing in a dry run. Returns whether it worked."""
    return _post(url, body)[0] if APPLY else True


def _post(url, body):
    request = urllib.request.Request(url, data=json.dumps(body).encode(),
                                     headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            return True, json.loads(response.read() or b"null")
    except urllib.error.HTTPError as e:
        print(f"  FAILED {e.code} {url}: {e.read().decode(errors='replace')[:300]}")
    except (urllib.error.URLError, TimeoutError) as e:
        print(f"  FAILED {url}: {e}")
    return False, None


def finish(changes, failures):
    if not APPLY:
        print(f"Dry run: {changes} change(s) to make, nothing written. Run again with --apply to write them.")
    else:
        print(f"Done: {changes - failures} change(s) written, {failures} failed")
    sys.exit(1 if failures else 0)
