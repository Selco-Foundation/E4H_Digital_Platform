"""
Step 2: creates or updates the labels of issue_types.json, for issue types and sub-types:
SERVICEDEFS.<MENUPATH> and SERVICEDEFS.<SERVICECODE>, upper case, module rainmaker-im, locale en_IN.

    LOCALIZATION_URL=http://localhost:8088 AUTH_TOKEN=<token> USER_UUID=<uuid> [USER_ID=<id>] \
        python3 2_seed_localization.py [--apply]

Without --apply nothing is written: the changes are only listed.
"""
import os
import sys
import urllib.parse

from common import TENANT_ID, check_arguments, finish, load_issue_types, read, request_info, write

LOCALIZATION_URL = os.environ.get("LOCALIZATION_URL", "http://localhost:8088").rstrip("/")
MODULE = "rainmaker-im"
OTHER_MODULE = "rainmaker-common"
LOCALE = "en_IN"


def build_labels(rows):
    """{key: label}. A key has no issue type in it, so entries sharing a code must share the label."""
    labels = {}
    for row in rows:
        for code, text in ((row["menuPath"], row["typeLabel"]), (row["serviceCode"], row["name"])):
            key = f"SERVICEDEFS.{code.upper()}"
            if labels.setdefault(key, text) != text:
                sys.exit(f"Two labels for {key}: {labels[key]!r} and {text!r}")
    return labels


def current(info, module):
    query = urllib.parse.urlencode({"tenantId": TENANT_ID, "module": module, "locale": LOCALE})
    messages = read(f"{LOCALIZATION_URL}/localization/messages/v1/_search?{query}", {"RequestInfo": info})
    return {m["code"]: m["message"] for m in messages.get("messages") or []}


def main():
    check_arguments(("--apply",))
    info = request_info()
    labels = build_labels(load_issue_types())
    existing, common = current(info, MODULE), current(info, OTHER_MODULE)

    changed = {k: v for k, v in labels.items() if existing.get(k) != v}
    print(f"{LOCALIZATION_URL}: {len(labels)} labels, {len(labels) - len(changed)} already right")
    for key, text in changed.items():
        print(f"  {'update' if key in existing else 'create'} {key}: "
              + (f"{existing[key]!r} -> " if key in existing else "") + repr(text))

    clashes = {k: common[k] for k, v in labels.items() if k in common and common[k] != v}
    if clashes:
        print(f"Also in {OTHER_MODULE} with another text, not changed here - a page loading both may show either:")
        for key, text in clashes.items():
            print(f"  {key}: {text!r} (ours: {labels[key]!r})")

    failures = 0
    if changed:
        messages = [{"code": k, "message": v, "module": MODULE, "locale": LOCALE} for k, v in changed.items()]
        if not write(f"{LOCALIZATION_URL}/localization/messages/v1/_upsert",
                     {"RequestInfo": info, "tenantId": TENANT_ID, "messages": messages}):
            failures = len(changed)
    finish(len(changed), failures)


if __name__ == "__main__":
    main()
