# Pricing v1 — mathematical preview

Admin-only POST /api/v1/pricing/preview proxies an internal FastAPI service. Run with Docker Compose; no public Python port is published. The service is a prototype for trusted, manually supplied comparable market observations. It is NOT a market feed, persisted quotation, production settlement or independently validated fair valuation. Never pass its output directly into finalRate. The existing transaction workflow is unchanged.

The engine uses latest observation per market, 7-day freshness, distance and recency decay (100 km and 3 days respectively), weighted median and MAD flags. Three distinct markets are required. MAD outliers are flagged, not removed. These thresholds are provisional policy choices. Market identity and comparability (crop, variety, grade, region and wholesale/farmgate basis) must be established by the operator; next phase will enforce them in stored observations. Distances are manually supplied in this preview. Reference spread is not a prediction interval.

Physical factor = (100 - actual foreign matter)/(100 - reference foreign matter) * (100 - actual moisture)/(100 - reference moisture). This assumes moisture measured on cleaned grain and consistent reference specifications. Reject beyond supplied quality limits; this is not food safety certification. The reference rate and equivalent weight are informational; the actual-weight rate is rounded to paise before multiplying by quantity. No speculative recovery premiums, ML, transport or processing costs are included.

## Example request
Use current ISO timestamps for three distinct comparable markets:
```json
{
  "quantityKg": "1000",
  "actualMoisturePct": "18",
  "referenceMoisturePct": "14",
  "actualForeignMatterPct": "2",
  "referenceForeignMatterPct": "0",
  "maxMoisturePct": "20",
  "maxForeignMatterPct": "3",
  "observations": [
    {"marketId":"A","observedAt":"REPLACE_WITH_CURRENT_ISO_TIMESTAMP","price":"2600","unit":"quintal","distanceKm":"10"},
    {"marketId":"B","observedAt":"REPLACE_WITH_CURRENT_ISO_TIMESTAMP","price":"26","unit":"kg","distanceKm":"10"},
    {"marketId":"C","observedAt":"REPLACE_WITH_CURRENT_ISO_TIMESTAMP","price":"26000","unit":"tonne","distanceKm":"10"}
  ]
}
```

Next: verified market ingestion, crop/variety identifiers, reviewed versioned policies, quality reports, immutable quote snapshots, approval binding and integration tests. AWS deployment is not updated yet.
