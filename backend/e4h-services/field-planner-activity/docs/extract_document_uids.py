"""Récupère le documentUid de chaque facility id.

Lancer :  python3 extract_document_uids.py

Fichiers lus, dans le même dossier que ce script :
  - dba-export.csv    (colonnes activity_facility_id et documentuid)
  - facility_ids.txt  (un id par ligne, avec ou sans guillemets)
Fichier écrit (écrasé à chaque lancement) :
  - document_uids.txt
"""
import csv
from pathlib import Path

DOSSIER = Path(__file__).resolve().parent

with open(DOSSIER / "dba-export.csv", encoding="utf-8-sig", newline="") as f:
    reports = {r["activity_facility_id"].strip().lower(): r["documentuid"].strip()
               for r in csv.DictReader(f)}

with open(DOSSIER / "facility_ids.txt", encoding="utf-8-sig") as f:
    wanted = [i for i in (l.strip().strip("\"'").strip().lower() for l in f) if i]

uids = [reports[i] for i in wanted if i in reports]
missing = [i for i in wanted if i not in reports]

(DOSSIER / "document_uids.txt").write_text("\n".join(uids) + "\n", encoding="utf-8")

print(f"{len(wanted)} facility id(s) -> {len(uids)} documentUid(s) dans document_uids.txt")
if missing:
    print(f"ATTENTION : {len(missing)} id(s) absent(s) de dba-export.csv :")
    print("\n".join(missing))
