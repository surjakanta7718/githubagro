# Data onboarding and verification

## Market observations
Obtain authorized API key and resource ID from data.gov.in. Independently verify resource ownership, fields (state, district, market, commodity, variety, grade, arrival_date, modal_price), price unit INR/quintal and arrival date DD/MM/YYYY, data license, update frequency and pagination semantics. Do not assume the resource matches because its name resembles AGMARKNET. Register verified market coordinates and exact normalized labels. Import one page manually in staging; reconcile received/inserted/skipped with raw source, investigate missing mappings and duplicate/conflicting dates. Verify three distinct fresh comparable markets within the pricing radius, compare sample quote by hand. Enable bounded worker only after coverage, ordering, API quotas and error handling are checked. Never use invented observations as live prices.

## Quality policies
Obtain crop/variety/grade-specific reviewed source, sampling protocol and measurement basis. Record source and version; distinguish quality pricing from safety rejection. Validate physical formula assumptions with agricultural expert. Test actual samples and documented uncertainty; do not treat a generic paddy example as official policy.

## RAG
Use licensed or permitted official excerpts, HTTPS reference, version, review expiry and explicit roles. Avoid personal/customer data. Evaluate English, Hindi and Bengali questions with expert ground truth, unsupported questions, conflicting/expired sources and injection attempts. Citation index validity alone does not establish factual accuracy.

## ML
Use pricing-service/ml/dataset-template.csv. Independent consented comparable gross realized trade rates and quote-time features only. Existing platform-generated rates are circular labels. Minimum 200 is a technical gate, not sufficient evidence. Review regional coverage, chronological leakage, geographic holdout, group bias, quantile calibration, economic feasibility, and ablation vs baseline. No automatic activation; retain deterministic fallback. Store data/artifacts securely outside Git. 
