# Phase 1A: foundation

Existing CommonJS and frontend endpoints are retained to reduce migration risk. /api/v1 aliases currently preserve legacy routes and payloads; they are not the final resource-oriented contract. Public registration allows farmer and mill_owner only. Inspectors must be provisioned by a trusted operator until an admin provisioning endpoint is implemented. Review existing privileged accounts and rotate exposed credentials before deployment.

## Remaining blockers before production
- Inspection assignment and completion are still non-atomic; implement MongoDB replica-set transactions and idempotency before live trade.
- OTP remains stored in plaintext and visible to its farmer; replace with quote-bound expiring keyed hashes and attempt limits. Secure random generation is only an interim fix.
- Existing inspectors must be verified. Test frontend handling of 403 responses and inspector onboarding.
- Implement rate limiting, refresh token rotation, centralized validation, integration tests and deployment test gates.
- Pricing remains manual until a separate validated quote engine replaces finalRate.
- Migrate to TypeScript and business-domain services incrementally.

Run backend tests with npm ci and npm test in backend/. This branch is not production-ready.
