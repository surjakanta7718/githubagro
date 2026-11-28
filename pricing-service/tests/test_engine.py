import unittest
from datetime import datetime, timezone, timedelta
from app.engine import calculate, PricingError

NOW = datetime(2026, 1, 1, tzinfo=timezone.utc)
def sample():
    return dict(quantityKg="1000", actualMoisturePct="18", referenceMoisturePct="14", actualForeignMatterPct="2", referenceForeignMatterPct="0", maxMoisturePct="20", maxForeignMatterPct="3", observations=[
        dict(marketId=m, observedAt=NOW.isoformat(), price=p, unit=u, distanceKm=10)
        for m,p,u in [("A",2600,"quintal"),("B",26,"kg"),("C",26000,"tonne"),("D",5000,"quintal")]
    ])
class EngineTests(unittest.TestCase):
    def test_units_and_physical_normalization(self):
        q = calculate(sample(), NOW)
        self.assertEqual(q["marketReferenceRate"], "26.00")
        self.assertEqual(q["normalizedRate"], "24.29")
        self.assertEqual(q["grossAmount"], "24290.00")
        self.assertEqual(q["flaggedMarkets"], ["d"])
    def test_stale_data(self):
        p = sample()
        for row in p["observations"]:
            row["observedAt"] = (NOW - timedelta(days=8)).isoformat()
        with self.assertRaises(PricingError):
            calculate(p, NOW)
    def test_duplicates_do_not_inflate_count(self):
        p = sample()
        p["observations"] = [p["observations"][0]] * 10
        with self.assertRaises(PricingError):
            calculate(p, NOW)
    def test_quality_rejection(self):
        p = sample()
        p["actualMoisturePct"] = 21
        with self.assertRaises(PricingError):
            calculate(p, NOW)
    def test_reference_quality_no_adjustment(self):
        p = sample()
        p["actualMoisturePct"] = 14
        p["actualForeignMatterPct"] = 0
        self.assertEqual(calculate(p, NOW)["normalizedRate"], "26.00")
    def test_negative_quantity(self):
        p = sample()
        p["quantityKg"] = -1
        with self.assertRaises(PricingError):
            calculate(p, NOW)
if __name__ == "__main__":
    unittest.main()
