"""Synthetic smoke test only; never evidence of real pricing accuracy."""
import csv
import tempfile
import unittest
from pathlib import Path
from datetime import datetime,timedelta,timezone
from ml.dataset import REQUIRED
from ml.train import train
class TrainingSmoke(unittest.TestCase):
    def test_pipeline(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/"fixture.csv"
            start=datetime(2024,1,1,tzinfo=timezone.utc)
            with p.open("w",newline="") as fp:
                w=csv.DictWriter(fp,fieldnames=REQUIRED);w.writeheader()
                for i in range(240):
                    ref=24+(i%11)/10;physical=ref*.95
                    w.writerow(dict(sampleId=str(i),quotedAt=(start+timedelta(days=i)).isoformat(),settledAt=(start+timedelta(days=i,hours=1)).isoformat(),verified="true",baselineVersion="1.0.0",targetRate=physical+0.2+(i%3)*.05,marketReferenceRate=ref,physicalRate=physical,actualMoisturePct=16,actualForeignMatterPct=1,quantityKg=500+i,variety="synthetic",region="synthetic",policyVersion="test"))
            report=train(p,Path(tmp)/"model")
            self.assertFalse(report["approvedForLivePricing"])
            self.assertEqual(report["status"],"research_only")
            self.assertTrue((Path(tmp)/"model"/"manifest.json").exists())
