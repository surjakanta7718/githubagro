# Phase 9B — staging operations and release gates

Phase 9A Terraform validate passed; browser two of three passed, admin test expected /admin immediately after login but application intentionally lands at /dashboard. Test now clicks Admin Dashboard before asserting /admin. Load test was skipped after browser failure. Dependency audit remains failed.

Terraform adds CPU target tracking (65%, 1–4 tasks), no healthy targets and 5xx CloudWatch alarms, optional existing SNS topic for notification, independent opt-in market worker with separate execution role/secret and no ingress. Thresholds are provisional; no alarm notifications unless a topic is supplied. Worker uses same app image, separate DB credentials recommended, worker secret contains MONGODB_URI, OGD_API_KEY, OGD_RESOURCE_ID. Same optional KMS key assumed for both secrets. Worker egress unrestricted pending network review. Worker desired count one; rolling overlap is possible and relies on existing leases. No resources created. Service and worker default disabled. Infrastructure apply even with service disabled costs money.

CI candidate image build depends on all eight previous jobs succeeding, saves local image archive and checksum as short-lived artifact; no registry push or AWS deployment. Archive checksum is integrity check, not signature or vulnerability scan. ECR image scan must be reviewed before enabling service. Existing deployment workflow remains gated. Do not merge to bypass failed checks.

## Release sequence
1. Resolve dependency audit on branch, verify all CI and browser/load results.
2. Independently review sources, feed credentials, model data and legacy units.
3. Create separate staging DB and backups; test restore into isolated instance. Stop writes before legacy migration; dry-run and reconcile first. Never use production DB for staging.
4. Review Terraform plan with approved budget, network, certificate and secret ARN; use encrypted remote state. Apply only with explicit approval. Build/push reviewed image digests and inspect image scans before enabling service.
5. Provision staging admin through controlled one-off task; disable bootstrap. Verify HTTPS, health, authorization, all four roles, quote approval, OTP, settlement and inventory.
6. Enable worker only with verified feed and mappings; inspect job failures and coverage. Configure alarm destination and test notifications.
7. Roll back to previous reviewed digests on application failure; ECS circuit breaker handles deployment health failures, not data corruption. Schema rollback needs compatible application or tested database restore, not automatic destructive reversal.
No production readiness claim; no actual cloud plan/apply, backups, restore or deployment executed. Real ML activation remains blocked on independent data.
