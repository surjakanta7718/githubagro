"""Separate commercial feasibility from independent commodity valuation."""
from decimal import Decimal as D, ROUND_HALF_UP, ROUND_CEILING, ROUND_FLOOR, localcontext
from .engine import number, money, PricingError

VERSION = "1.0.0"
CENT = D("0.01")
PRODUCTS = ("headRice", "brokenRice", "bran", "husk", "loss")

def calculate_economics(payload):
    with localcontext() as ctx:
        ctx.prec = 34
        return _calculate(payload)

def _calculate(p):
    quantity = number(p["quantityKg"], "quantity", "0.001", 1000000)
    reference = number(p["independentRate"], "independent rate", "0.01", 1000000)
    farmer_min = number(p["farmerMinimumRate"], "farmer minimum", "0.01", 1000000)
    buyer_budget = number(p["buyerBudgetRate"], "buyer budget", "0.01", 1000000)
    cost = number(p["processingCostPerKg"], "processing cost", 0, 1000000)
    freight = number(p["buyerLogisticsCostPerKg"], "buyer logistics cost", 0, 1000000)
    margin = number(p["targetMarginPerKg"], "target margin", 0, 1000000)
    farmer_charge = number(p["farmerChargesPerKg"], "farmer charges", 0, 1000000)
    alpha = number(p["farmerBargainingWeight"], "bargaining weight", "0.01", "0.99")
    outputs = p["outputs"]
    if set(outputs) != set(PRODUCTS):
        raise PricingError("Exactly five paddy milling output categories required")
    breakdown = {}
    total_yield, revenue = D(0), D(0)
    for name in PRODUCTS:
        row = outputs[name]
        y = number(row["yieldPct"], name + " yield", 0, 100)
        price = number(row["outputPricePerKg"], name + " output price", 0, 1000000)
        if name == "loss" and price != 0:
            raise PricingError("Process loss cannot have sales revenue")
        total_yield += y
        value = y * price / 100
        revenue += value
        breakdown[name] = {"yieldPct": str(y), "outputPricePerKg": money(price), "revenuePerKgPaddy": str(value)}
    if total_yield != 100:
        raise PricingError("Output yields must sum to 100 percent on actual input weight basis")
    if D(str(outputs["headRice"]["yieldPct"])) + D(str(outputs["brokenRice"]["yieldPct"])) <= 0:
        raise PricingError("Rice recovery must be positive")
    economic_cap = revenue - cost - freight - margin
    # Farmer minimum is net of farmer charges; buyer budget includes buyer freight.
    reservation = farmer_min + farmer_charge
    buyer_cap = min(buyer_budget - freight, economic_cap)
    lower = reservation.quantize(CENT, rounding=ROUND_CEILING)
    upper = buyer_cap.quantize(CENT, rounding=ROUND_FLOOR)
    result = {
        "economicsVersion": VERSION, "currency": "INR", "unit": "kg",
        "independentRate": money(reference), "outputBreakdown": breakdown,
        "outputRevenuePerKg": money(revenue), "economicBuyerCap": money(economic_cap),
        "farmerGrossMinimum": money(lower), "buyerGrossMaximum": money(upper),
        "feasible": lower <= upper,
        "requiresApproval": True,
        "warnings": ["Scenario only; verify recovery yields, output prices, costs and consent",
                     "Independent valuation is unchanged; a feasible bargain is not proof of a fair price"]
    }
    if lower > upper:
        return {**result, "recommendedSettlementRate": None, "reason": "No feasible commercial overlap"}
    # Closed-form weighted Nash solution for linear utilities; clamp to whole paise.
    nash = reservation + alpha * (buyer_cap - reservation)
    rate = max(lower, min(upper, nash.quantize(CENT, rounding=ROUND_HALF_UP)))
    result.update({
        "recommendedSettlementRate": money(rate),
        "grossCropAmount": money(rate * quantity),
        "farmerNetAmount": money((rate - farmer_charge) * quantity),
        "buyerDeliveredCost": money((rate + freight) * quantity),
        "estimatedMillMarginPerKg": money(revenue - cost - freight - rate),
        "marketAnchoredAlternativeRate": money(max(lower, min(upper, reference.quantize(CENT, rounding=ROUND_HALF_UP)))),
        "differenceFromIndependentRate": money(rate - reference),
        "independentRateWithinCommercialBounds": lower <= reference <= upper
    })
    return result
