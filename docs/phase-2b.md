# Phase 2B — persistent valuation pilot

Configure OGD_API_KEY and OGD_RESOURCE_ID from the official data.gov.in daily mandi resource API panel; no credentials or resource identifier are bundled. Confirm the selected resource provides modal_price in INR/quintal and arrival_date in DD/MM/YYYY, plus state/district/market/commodity/variety/grade. The adapter is not live-tested. Missing/invalid/unmapped rows are skipped; corrected same-day values remain separate records and can trigger conflict rejection. No automatic scheduler yet; invoke bounded imports manually or via an approved external scheduler.

All paths below use /api/v1/valuation and authenticated users.
1. Admin POST /varieties: cropId, name, commodityLabel, varietyLabel (exact source labels).
2. Admin POST /markets: state,district,name,latitude,longitude (verified mapping).
3. Admin POST /policies: varietyId,grade,version,sourceReference,referenceMoisturePct,referenceForeignMatterPct,maxMoisturePct,maxForeignMatterPct. Admin records a reviewed reference; this does not certify agricultural validity.
4. Admin POST /market-imports: {"offset":0}. Follow nextOffset for subsequent pages. Import only mapped observations.
5. Assigned inspector POST /inspections/:inspectionId/reports: varietyId,quantityKg,actualMoisturePct,actualForeignMatterPct,latitude,longitude,evidenceReference. Location/evidence are self-reported; verification pending.
6. Admin POST /quotes: reportId,policyId. Select same variety/grade recent observations within 200 km of reported location, call Python service, store input snapshot including observation IDs and policy version, result and expiry (1 hour).
7. GET /quotes/:id: admin or authorized transaction participant.

Quotes are insert-only through these APIs; database administrators can still alter data. They are review-only, not settlement authority. Wholesale vs farm-gate basis, quality comparability, policy approval separation, market coverage, geographic evidence, food safety and credentials need validation. No UI, automatic scheduling, quote approval or finalRate replacement yet. Index creation/migration and replica-set integration tests are required before release. No AWS deployment changes.
