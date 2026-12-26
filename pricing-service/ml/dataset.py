"""Offline reviewed CSV ingestion; no customer identifiers are model features."""
import csv
from datetime import datetime, timezone
import math

FEATURES = ("marketReferenceRate", "physicalRate", "actualMoisturePct", "actualForeignMatterPct", "quantityKg")
CATEGORIES = ("variety", "region", "policyVersion")
REQUIRED = ("sampleId", "quotedAt", "settledAt", "verified", "baselineVersion", "targetRate", *FEATURES, *CATEGORIES)

def date(s):
    t = datetime.fromisoformat(s.replace("Z", "+00:00"))
    if t.tzinfo is None:
        raise ValueError("Timezone required")
    return t.astimezone(timezone.utc)

def numeric(row, key, low, high):
    x = float(row[key])
    if not math.isfinite(x) or not low <= x <= high:
        raise ValueError("Invalid " + key)
    return x

def load_csv(path):
    rows, seen = [], set()
    with open(path, newline="", encoding="utf-8") as fp:
        reader = csv.DictReader(fp)
        if not set(REQUIRED).issubset(reader.fieldnames or []):
            raise ValueError("Missing required dataset fields")
        for row in reader:
            if row["verified"] != "true":
                continue
            sample = row["sampleId"].strip()
            if not sample or sample in seen:
                raise ValueError("Duplicate or empty sample ID")
            quoted, settled = date(row["quotedAt"]), date(row["settledAt"])
            if not quoted <= settled <= datetime.now(timezone.utc):
                raise ValueError("Invalid quote/settlement chronology")
            if row["baselineVersion"] != "1.0.0":
                raise ValueError("Unsupported baseline version")
            clean = {"sampleId":sample, "quotedAt":quoted, "settledAt":settled}
            for key in CATEGORIES:
                clean[key] = row[key].strip()
                if not clean[key] or len(clean[key]) > 200:
                    raise ValueError("Missing category")
            for key in ("marketReferenceRate", "physicalRate", "targetRate"):
                clean[key] = numeric(row,key,.01,1000000)
            clean["actualMoisturePct"] = numeric(row,"actualMoisturePct",0,40)
            clean["actualForeignMatterPct"] = numeric(row,"actualForeignMatterPct",0,30)
            clean["quantityKg"] = numeric(row,"quantityKg",.001,1000000)
            rows.append(clean)
            seen.add(sample)
    return sorted(rows,key=lambda r:(r["quotedAt"],r["sampleId"]))

def chronological_split(rows, min_rows=200):
    if len(rows)<min_rows:
        raise ValueError(f"At least {min_rows} reviewed records required for experimental training")
    # Cutoffs use complete timestamp groups. Labels not known at the next cutoff are purged.
    a,b,c = (rows[int(len(rows)*p)]["quotedAt"] for p in (.5,.65,.8))
    if not a<b<c:
        raise ValueError("Insufficient distinct quote timestamps")
    train=[r for r in rows if r["quotedAt"]<a and r["settledAt"]<a]
    residual=[r for r in rows if a<=r["quotedAt"]<b and r["settledAt"]<b]
    calibration=[r for r in rows if b<=r["quotedAt"]<c and r["settledAt"]<c]
    test=[r for r in rows if c<=r["quotedAt"]]
    if min(map(len,(train,residual,calibration,test)))<20:
        raise ValueError("Insufficient observations after chronological purging")
    return train,residual,calibration,test
