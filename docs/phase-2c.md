# Phase 2C — Paddy processing economics and bargaining preview

POST /api/v1/valuation/quotes/:id/economics-preview (verified admin only).
The server loads the unexpired stored quote and quality report; callers cannot supply the independent rate or weight. The endpoint supports paddy crop names listed in economicValuationService.js; other crops require separate recovery strategies.

Example body (synthetic values, not actual market prices):
```json
{
  "farmerMinimumRate":"21",
  "buyerBudgetRate":"30",
  "processingCostPerKg":"2.50",
  "buyerLogisticsCostPerKg":"0.50",
  "farmerChargesPerKg":"0",
  "targetMarginPerKg":"2",
  "farmerBargainingWeight":"0.5",
  "outputs":{
    "headRice":{"yieldPct":62,"outputPricePerKg":"38"},
    "brokenRice":{"yieldPct":8,"outputPricePerKg":"24"},
    "bran":{"yieldPct":8,"outputPricePerKg":"18"},
    "husk":{"yieldPct":20,"outputPricePerKg":"5"},
    "loss":{"yieldPct":2,"outputPricePerKg":"0"}
  }
}
```

All recovery percentages refer to the actual incoming lot's mass; the five categories must total 100%. Output prices are INR/kg of output. Costs and margins are INR/kg of incoming paddy. Farmer minimum is net of farmer charges, buyer budget is inclusive of buyer freight but exclusive of processing costs. Revenue = sum(yield * output price). Economic purchase cap = revenue - processing - buyer freight - target margin. Gross farmer floor = farmer net minimum + farmer charges. Gross buyer cap = min(economic cap, buyer delivered budget - freight). If the whole-paise interval is empty, return no recommendation. Otherwise compute weighted Nash solution using linear surplus functions. The independent normalized rate remains unchanged and a market-anchored alternative is provided. A bargain may lie outside independent market valuation; this is not a fairness guarantee. No raw market spread is treated as a calibrated prediction interval.

All commercial inputs are hypothetical admin-entered scenario assumptions, not verified buyer/farmer declarations or observed output prices. This endpoint does not persist a proposal, send offers, approve quotes or change inventory or settlement. No tax, finance, loss beyond specified mass balance or other charges are inferred. Next phase requires immutable commercial proposals, independent policy validation and explicit approvals. No production deployment.
