# Phase 5A — offline ML research pipeline

Phase 4A CI passed, including the replica-set transaction test. This milestone is deliberately offline. The production pricing API still uses the deterministic statistical/physical baseline; no ML artifacts are loaded or trusted by the running service.

## Dataset
Use ml/dataset-template.csv. Populate only independently reviewed, consented, comparable transactions with actual realized gross INR/kg, quote-time baseline features, independently recorded regional and variety categories, and verified settlement dates. The verified flag represents an external review process, not automatic proof. Exclude personally identifying data and unrelated charges. Current platform settlements equal the platform's own baseline by design; exporting those as independent labels would cause circular learning. No automatic export or claim that existing records are suitable. Historical deals may embed unfairness. Need independently validated trade records and market-basis alignment. Dataset IDs are opaque and deduplicated, timestamps timezone-aware. Minimum 200 reviewed records and at least 20 in each partition are technical experiment gates, not statistical adequacy guarantees.

## Run
From pricing-service:
```sh
python -m pip install -r requirements-ml.txt
python -m ml.train --dataset /secure/reviewed.csv --output /secure/model-run-001
```
The destination must be new. Do not commit training data or serialized models. Only load artifacts from a trusted training pipeline; joblib uses pickle. The trainer saves Ridge and CatBoost artifacts and an evaluation manifest with SHA-256 dataset hash, time ranges, metrics, model status and region breakdowns. Quantiles use chronological calibration with empirical interval coverage. No guarantee under shift. The split is 50/15/15/20 by quote time, purging labels not available at the next cutoff. Baseline plus regularized hedonic correction, then a residual model trained on a separate later period; no double-counted physical correction by design, but empirical ablation is needed. Model targets realized gross rate, not objective fair value. No geographic holdout, fairness audit, SHAP, drift monitor, model registry approval, or online inference yet. Synthetic CI smoke test only checks executable training pipeline. Do not activate an ML model until independent validation, security, fairness and business review. Dependency audit and live feed remain release blockers.
