import csv
import tempfile
import unittest
from pathlib import Path
from datetime import datetime,timedelta,timezone
from ml.dataset import REQUIRED,load_csv,chronological_split
def fixture(n=240):
    start=datetime(2024,1,1,tzinfo=timezone.utc)
    return [dict(sampleId=str(i),quotedAt=(start+timedelta(days=i)).isoformat(),settledAt=(start+timedelta(days=i,hours=1)).isoformat(),verified="true",baselineVersion="1.0.0",targetRate="25",marketReferenceRate="26",physicalRate="24",actualMoisturePct="18",actualForeignMatterPct="2",quantityKg="1000",variety="paddy",region="test",policyVersion="v1") for i in range(n)]
class DatasetTests(unittest.TestCase):
    def load(self,rows):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t)/"data.csv"
            with p.open("w",newline="") as fp:
                w=csv.DictWriter(fp,fieldnames=REQUIRED);w.writeheader();w.writerows(rows)
            return load_csv(p)
    def test_time_split(self):
        groups=chronological_split(self.load(fixture()))
        for a,b in zip(groups,groups[1:]):
            self.assertLess(max(r["settledAt"] for r in a),min(r["quotedAt"] for r in b))
    def test_duplicate_rejected(self):
        rows=fixture(2);rows[1]["sampleId"]=rows[0]["sampleId"]
        with self.assertRaises(ValueError):self.load(rows)
    def test_unverified_excluded(self):
        rows=fixture(2);rows[1]["verified"]="false"
        self.assertEqual(len(self.load(rows)),1)
    def test_small_dataset_rejected(self):
        with self.assertRaises(ValueError):chronological_split(self.load(fixture(10)))
    def test_late_label_purged(self):
        rows=fixture();rows[119]["settledAt"]=rows[125]["settledAt"]
        a,*_=chronological_split(self.load(rows))
        self.assertNotIn("119",[r["sampleId"] for r in a])
