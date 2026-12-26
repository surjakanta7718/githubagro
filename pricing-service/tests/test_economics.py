import unittest
from app.economics import calculate_economics
from app.engine import PricingError

def sample():
    return dict(quantityKg="1000", independentRate="25.30", farmerMinimumRate="24",
        buyerBudgetRate="30", processingCostPerKg="2.50", buyerLogisticsCostPerKg="0.50",
        farmerChargesPerKg="0", targetMarginPerKg="2", farmerBargainingWeight="0.5",
        outputs={k:dict(yieldPct=y,outputPricePerKg=p) for k,y,p in [
            ("headRice",62,38),("brokenRice",8,24),("bran",8,18),("husk",20,5),("loss",2,0)]})

class EconomicsTests(unittest.TestCase):
    def test_feasible_nash(self):
        p=sample()
        p["farmerMinimumRate"]="21"
        r=calculate_economics(p)
        self.assertEqual(r["outputRevenuePerKg"],"27.92")
        self.assertEqual(r["economicBuyerCap"],"22.92")
        self.assertTrue(r["feasible"])
        self.assertEqual(r["recommendedSettlementRate"],"21.96")
        self.assertEqual(r["independentRate"],"25.30")
        self.assertFalse(r["independentRateWithinCommercialBounds"])
        self.assertEqual(r["estimatedMillMarginPerKg"],"2.96")
    def test_no_overlap(self):
        r=calculate_economics(sample())
        self.assertFalse(r["feasible"])
        self.assertIsNone(r["recommendedSettlementRate"])
    def test_yield_mass_balance(self):
        p=sample()
        p["outputs"]["loss"]["yieldPct"]=3
        with self.assertRaises(PricingError): calculate_economics(p)
    def test_loss_revenue_rejected(self):
        p=sample()
        p["outputs"]["loss"]["outputPricePerKg"]=1
        with self.assertRaises(PricingError): calculate_economics(p)
    def test_freight_and_farmer_charges(self):
        p=sample()
        p.update(farmerMinimumRate="20",farmerChargesPerKg="1",buyerBudgetRate="23")
        r=calculate_economics(p)
        self.assertEqual(r["farmerGrossMinimum"],"21.00")
        self.assertEqual(r["buyerGrossMaximum"],"22.50")
        self.assertEqual(r["recommendedSettlementRate"],"21.75")
        self.assertEqual(r["farmerNetAmount"],"20750.00")
        self.assertEqual(r["buyerDeliveredCost"],"22250.00")
    def test_rounding_does_not_break_constraints(self):
        p=sample()
        p.update(farmerMinimumRate="22.915",buyerBudgetRate="23.416")
        r=calculate_economics(p)
        self.assertFalse(r["feasible"])
    def test_negative_cost_rejected(self):
        p=sample()
        p["processingCostPerKg"]=-1
        with self.assertRaises(PricingError): calculate_economics(p)
