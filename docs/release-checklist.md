# Release checklist — development candidate

Verified Phase 9B run 46204024598: seven functional jobs passed; dependency audit failed; release-images skipped. Chromium 3/3 smoke tests passed. Local health load: 300 requests, 10 concurrency, zero failures, p50 11.26 ms, p95 28.88 ms, p99 185.24 ms, 517.11 req/s. Single CI run, not production SLA or settlement throughput.

- [ ] Resolve high/critical dependency findings, review compatible package/lockfile changes and rerun all CI. Automatic candidate patch is not an applied fix. Python and container vulnerability scans also required.
- [ ] Complete role-by-role settlement browser tests and authorization/security review, including localStorage token migration and production abuse limits.
- [ ] Verify live government feed, quality standards and reference units; independent ML dataset and RAG evaluation before enabling AI in production.
- [ ] Confirm old inventory units, backup and test restore, stop writes, dry-run migration, reconcile, then apply only with approval.
- [ ] Create separate staging database, scoped credentials and reviewed network/secret configuration. Review cost and Terraform plan before provisioning.
- [ ] Verify immutable image digests and scan, deploy staging only after approval; test HTTPS, rollback, alarms, worker, load and full transaction.
- [ ] Establish operational owners, incident response, backups, restore objectives, privacy and data retention policy.
- [ ] Obtain explicit production approval; keep existing deployment disabled until then.

No production changes, database migration or actual cloud provisioning have occurred. 
