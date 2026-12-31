#!/usr/bin/env python3
"""Drive the INSTALLATION_REPORT_BOM backfill endpoint over a list of documentUids.

The endpoint regenerates one PDF per call and is capped (see
activity.installation-report.regenerate.max-batch-size), so ~170 documents have to be sent in
batches. This script splits the list, calls the endpoint, writes one CSV row per document and
concatenates the returned SQL - and is resumable: documents already present in the output CSV
with status REGENERATED are skipped on a re-run.

Standard library only; no pip install needed.

    export E4H_AUTH_TOKEN=...
    python3 run_installation_report_backfill.py \
        --host https://<env>/activity \
        --uids document_uids.txt \
        --user-uuid <uuid of the operator> \
        --out-dir ./backfill-run

Add --no-dry-run once the dry-run PDFs have been reviewed; only then is SQL produced.
"""
import argparse
import csv
import json
import os
import sys
import time
import urllib.error
import urllib.request

ENDPOINT = "/v1/activities/installation-report/_regenerate"

RESULT_COLUMNS = ["documentUid", "activityFacilityId", "facilityName", "systemType",
                  "processInstanceId", "oldFileStoreId", "newFileStoreId", "status", "error"]


def read_uids(path):
    with open(path, encoding="utf-8") as handle:
        return [line.strip() for line in handle if line.strip() and not line.startswith("#")]


def already_done(results_csv):
    if not os.path.exists(results_csv):
        return set()
    with open(results_csv, newline="", encoding="utf-8") as handle:
        return {row["documentUid"] for row in csv.DictReader(handle) if row.get("status") == "REGENERATED"}


def request_info(args):
    return {
        "apiId": "installation-report-backfill",
        "ver": "1.0",
        "ts": int(time.time() * 1000),
        "action": "POST",
        "msgId": "backfill|en_IN",
        "authToken": args.auth_token,
        "userInfo": {
            "uuid": args.user_uuid,
            "type": "SYSTEM",
            "tenantId": args.tenant_id,
            "roles": [{"code": role, "tenantId": args.tenant_id} for role in args.roles.split(",")],
        },
    }


def call(args, batch):
    payload = json.dumps({
        "RequestInfo": request_info(args),
        "documentUids": batch,
        "tenantId": args.tenant_id,
        "dryRun": args.dry_run,
    }).encode("utf-8")
    request = urllib.request.Request(args.host.rstrip("/") + ENDPOINT, data=payload,
                                     headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(request, timeout=args.timeout) as response:
        return json.loads(response.read().decode("utf-8"))


def main():
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--host", required=True, help="field-planner-activity base URL, context path included")
    parser.add_argument("--uids", required=True, help="file holding one documentUid per line")
    parser.add_argument("--user-uuid", required=True, help="written to eg_wf_document_v2.lastmodifiedby")
    parser.add_argument("--out-dir", default="backfill-run")
    parser.add_argument("--tenant-id", default="in")
    parser.add_argument("--roles", default="SYSTEM")
    parser.add_argument("--batch-size", type=int, default=25)
    parser.add_argument("--timeout", type=int, default=600)
    parser.add_argument("--auth-token", default=os.environ.get("E4H_AUTH_TOKEN"))
    parser.add_argument("--no-dry-run", dest="dry_run", action="store_false",
                        help="ask for the SQL; without it the run only generates and reports PDFs")
    parser.set_defaults(dry_run=True)
    args = parser.parse_args()

#     if not args.auth_token:
#         parser.error("no auth token: pass --auth-token or set E4H_AUTH_TOKEN")

    os.makedirs(args.out_dir, exist_ok=True)
    results_csv = os.path.join(args.out_dir, "results.csv")
    sql_path = os.path.join(args.out_dir, "backfill.sql")

    uids = read_uids(args.uids)
    done = already_done(results_csv)
    pending = [uid for uid in uids if uid not in done]
    print(f"{len(uids)} documentUid(s), {len(done)} already regenerated, {len(pending)} to go "
          f"({'dry run' if args.dry_run else 'SQL requested'})")

    write_header = not os.path.exists(results_csv)
    failures = 0
    with open(results_csv, "a", newline="", encoding="utf-8") as results_handle:
        writer = csv.DictWriter(results_handle, fieldnames=RESULT_COLUMNS, extrasaction="ignore")
        if write_header:
            writer.writeheader()

        for start in range(0, len(pending), args.batch_size):
            batch = pending[start:start + args.batch_size]
            print(f"  batch {start // args.batch_size + 1}: {len(batch)} document(s)...", end=" ", flush=True)
            try:
                response = call(args, batch)
            except urllib.error.HTTPError as error:
                print(f"HTTP {error.code}\n{error.read().decode('utf-8', 'replace')[:2000]}")
                sys.exit(1)

            for result in response.get("Results", []):
                writer.writerow(result)
                if result.get("status") != "REGENERATED":
                    failures += 1
            results_handle.flush()

            sql = response.get("SqlScript")
            if sql:
                # One section per batch, each with its own backup table and its own rollback -
                # the DBA can run and verify them one at a time.
                with open(sql_path, "a", encoding="utf-8") as sql_handle:
                    sql_handle.write(f"-- ===== batch {start // args.batch_size + 1} "
                                     f"({len(batch)} document(s)) =====\n")
                    sql_handle.write(sql)
                    sql_handle.write("\n\n")
            print(f"{response.get('RegeneratedCount')} regenerated, {response.get('FailedCount')} failed")

    print(f"\nresults : {results_csv}")
    if os.path.exists(sql_path):
        print(f"sql     : {sql_path}")
    if failures:
        print(f"\n{failures} document(s) failed - inspect the error column, then re-run this script "
              f"to retry only those.")
        sys.exit(2)


if __name__ == "__main__":
    main()
