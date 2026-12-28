"""
Step 1: creates or updates the entries of issue_types.json in MDMS Incident.ServiceDefs.

    MDMS_URL=http://localhost:8285 \
        python3 1_seed_service_defs.py [--apply] [--deprecate-others] [--deactivate-components]

Without --apply nothing is written: the changes are only listed. See the README for the options.
"""
import os

from common import TENANT_ID, check_arguments, finish, load_issue_types, read, request_info, write
import sys

SCHEMA = "Incident.ServiceDefs"
COMPONENT_SCHEMA = "Incident.Component"
MDMS_URL = os.environ.get("MDMS_URL", "http://localhost:8285").rstrip("/")
SEARCH_LIMIT = 2000

NEW_ENTRY = {"slaHours": 264, "department": "O&M"}


def norm(value):
    return str(value or "").strip().lower()


def search(info, schema):
    records = read(f"{MDMS_URL}/egov-mdms-service/v2/_search",
                   {"RequestInfo": info, "MdmsCriteria": {"tenantId": TENANT_ID, "schemaCode": schema,
                                                          "limit": SEARCH_LIMIT, "offset": 0}}).get("mdms") or []
    if len(records) >= SEARCH_LIMIT:
        sys.exit(f"{schema} has {SEARCH_LIMIT} records or more: raise SEARCH_LIMIT")
    return records


def check_schema(info):
    """The schema can't be changed through the API, so stop when it refuses the fields used here."""
    found = read(f"{MDMS_URL}/egov-mdms-service/schema/v1/_search",
                 {"RequestInfo": info, "SchemaDefCriteria": {"tenantId": TENANT_ID, "codes": [SCHEMA]}}
                 ).get("SchemaDefinitions") or []
    if not found:
        sys.exit(f"Schema {SCHEMA} not found for tenant {TENANT_ID}")
    definition = found[0].get("definition") or {}
    properties = definition.get("properties") or {}
    missing = [p for p in ("channel", "order") if p not in properties]
    if missing and definition.get("additionalProperties") is False:
        sys.exit(f"Schema {SCHEMA} refuses {missing}: add them to its definition first (see the README)")
    channels = (properties.get("channel") or {}).get("enum")
    if channels and not {"HF", "CRM"} <= set(channels):
        sys.exit(f"Schema {SCHEMA} only accepts the channels {channels}: add HF and CRM (see the README)")


def matches(row, data):
    """HF entries are matched on their code alone, since their menuPath may be an earlier one."""
    if (row["channel"] == "HF") != (data.get("channel") == "HF"):
        return False
    same_code = str(data.get("serviceCode") or "").strip() == row["serviceCode"]
    return same_code and (row["channel"] == "HF" or norm(data.get("menuPath")) == norm(row["menuPath"]))


def find(row, records):
    """The environment's entry of a row. Several can share a type and code: the one in use comes first."""
    candidates = [r for r in records if matches(row, r["data"])]
    return min(candidates, default=None, key=lambda r: (
        not r.get("isActive"), not r["data"].get("active"), bool(r["data"].get("deprecated")), r["data"].get("id") or 0))


def expected_data(row):
    """An RMS entry is stored as a deprecated CRM one: nobody is offered it, and im-services, which only
    asks for an active entry, still accepts the tickets rms-service raises with it."""
    rms_only = row["channel"] == "RMS"
    data = {k: row[k] for k in ("serviceCode", "menuPath", "name", "priority")}
    data["channel"] = "CRM" if rms_only else row["channel"]
    if "order" in row:
        data["order"] = row["order"]
    return {**data, "active": True, "deprecated": rms_only}


def label(data):
    return f"{data.get('channel') or '-'} {data.get('menuPath')} / {data.get('serviceCode')}"


def save(info, schema, record):
    return write(f"{MDMS_URL}/egov-mdms-service/v2/_update/{schema}", {"RequestInfo": info, "Mdms": record})


def main():
    check_arguments(("--apply", "--deprecate-others", "--deactivate-components"))
    info = request_info()
    check_schema(info)
    records = search(info, SCHEMA)
    next_id = max([r["data"].get("id") or 0 for r in records], default=0) + 1
    changes = failures = 0
    listed = set()

    print(f"{MDMS_URL}: {len(records)} {SCHEMA} records")
    for row in load_issue_types():
        expected = expected_data(row)
        record = find(row, records)
        if record is None:
            data = {"id": next_id, "keywords": row["name"].lower(), **NEW_ENTRY, **expected}
            next_id += 1
            print(f"  create {label(data)}: {row['name']}, {row['priority']} (id {data['id']})")
            ok = write(f"{MDMS_URL}/egov-mdms-service/v2/_create/{SCHEMA}",
                       {"RequestInfo": info, "Mdms": {"tenantId": TENANT_ID, "schemaCode": SCHEMA,
                                                      "data": data, "isActive": True}})
        else:
            listed.add(id(record))
            data = record["data"]
            # A CRM / RMS entry keeps the way the environment writes its type: tickets store it.
            if row["channel"] != "HF":
                expected["menuPath"] = data["menuPath"]
            changed = {k: (data.get(k), v) for k, v in expected.items() if data.get(k) != v}
            if "componentCode" in data:
                changed["componentCode"] = (data["componentCode"], None)
            if not changed and record.get("isActive"):
                continue
            print(f"  update {label(data)}: " + (", ".join(f"{k} {a!r} -> {b!r}" for k, (a, b) in changed.items())
                                                 or "activate"))
            data.update(expected)
            data.pop("componentCode", None)
            record["isActive"] = True
            ok = save(info, SCHEMA, record)
        changes += 1
        failures += not ok

    others = [r for r in records if id(r) not in listed and r.get("isActive")
              and r["data"].get("active") and not r["data"].get("deprecated")]
    deprecate = "--deprecate-others" in sys.argv
    print(f"Entries still offered but not in the list: {len(others)}"
          + ("" if deprecate or not others else " (left as they are; --deprecate-others hides them)"))
    for record in sorted(others, key=lambda r: label(r["data"])):
        print(f"  {'deprecate' if deprecate else 'kept'} {label(record['data'])}: {record['data'].get('name')}")
        if deprecate:
            record["data"]["deprecated"] = True
            changes += 1
            failures += not save(info, SCHEMA, record)

    if "--deactivate-components" in sys.argv:
        for record in search(info, COMPONENT_SCHEMA):
            if record.get("isActive"):
                print(f"  deactivate {COMPONENT_SCHEMA} {record['data'].get('code')}")
                record["isActive"] = False
                changes += 1
                failures += not save(info, COMPONENT_SCHEMA, record)

    finish(changes, failures)


if __name__ == "__main__":
    main()
