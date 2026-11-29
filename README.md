# AgroConnect 2.0

Intelligent Agricultural Procurement, Quality-Aware Pricing and Supply Chain Management Platform.

AgroConnect connects farmers, mill owners, inspectors and administrators through a reviewed procurement workflow. Its core contribution is the Hybrid Quality-Aware Agricultural Price Normalization Engine (HQAPNE). It normalizes current comparable market observations; it is not a future price predictor or a guarantee of fair value.

**Status:** development candidate, not production ready. Functional CI, browser smoke, local health load and Terraform validation passed on Phase 9B. Dependency audit failed; release image generation was skipped. No live market feed, reviewed RAG corpus or independent agricultural ML dataset has been verified. No cloud resources provisioned.

## Architecture

```mermaid
flowchart TD
 U[Four role dashboards] --> A[Express REST API]
 A --> D[(MongoDB replica set)]
 A --> P[FastAPI pricing]
 A --> R[Read-only agent and RAG]
 R --> E[External AI provider]
 W[Optional market worker] --> D
 W --> G[Government market API]
 M[Offline ML research] -. reviewed data only .-> D
```

React/Vite, Node.js/Express MVC with domain services, Mongoose, Python/FastAPI, Docker Compose and GitHub Actions. Terraform staging draft uses ECS Fargate, ECR, ALB, Secrets Manager and CloudWatch. ML training is offline and never automatically loaded.

## Local installation

Requirements: Git, Docker Engine and Compose v2. Clone the repository, check out the upgrade branch and copy .env.example to .env. Generate two separate secrets with openssl rand -hex 32. Replace placeholders; never commit .env. Use synthetic data locally.

```sh
git checkout upgrade/phase-1-foundation
cp .env.example .env
# edit .env before continuing
docker compose up --build -d --wait
```

Open http://localhost:8080. First boot needs BOOTSTRAP_ADMIN=true and a unique strong admin password. Disable bootstrap after provisioning. Local MongoDB is unauthenticated but not published to the host; this is not a production database. Stop with docker compose down (do not add -v unless intentionally deleting local data).

## Workflow

1. Admin registers crops, varieties, verified market coordinates and reviewed quality policy.
2. Mill owner creates a kilogram-based requirement, optionally configures matching.
3. Farmer submits offer. Admin assigns verified inspector.
4. Inspector measures crop quality and records evidence reference.
5. Admin generates a quote from comparable recent observations, reviews and publishes exact terms.
6. Farmer and mill approve. Farmer issues a short-lived proposal-bound OTP; assigned inspector completes transaction.
7. Inventory deducts integer grams atomically; monetary settlement is stored in paise. No payment transfer implemented.

## Pricing

Weighted median of at least three distinct recent comparable markets, recency/proximity weights, MAD outlier flagging, dry matter and foreign matter conversion. Reviewed policy limits are hard gates, not food safety certification. Milling economics and Nash bargaining are hypothetical scenarios, not automatic transaction authorization. Matching uses indicative mill rates and straight-line freight estimates, not road routes or guaranteed quote. Offline Ridge/CatBoost/quantile pipeline requires independently reviewed transactions; do not train on platform-generated settlements as if independent ground truth.

## Optional services

Government feed: configure OGD_API_KEY and OGD_RESOURCE_ID after verifying resource schema, units and access. Run docker compose --profile market-worker up --build -d to enable hourly bounded imports. No real feed verified. RAG: configure OPENAI_API_KEY and OPENAI_CHAT_MODEL supporting JSON and tool calling, then ingest licensed reviewed excerpts with role/expiry metadata. No seed corpus, no live provider evaluation. Questions and excerpts go to the provider; do not enter sensitive data. Agent is read-only.

## Tests and API

```sh
cd backend && npm ci && npm test
# separate shell, repository root
cd pricing-service && python -m pip install -r requirements.txt && python -m unittest discover -s tests -v
```

Integration tests require an isolated MongoDB replica set via TEST_MONGODB_URI. Browser CI runs isolated Compose with synthetic accounts. Local load smoke: node tests/load/health-load.mjs. This only measures health endpoint, not business throughput.

API reference: http://localhost:8080/api/v1/openapi.json (partial). Admin metrics: GET /api/v1/operations/metrics. No full OpenAPI contract or Swagger UI yet.

## Release

Read [release checklist](docs/release-checklist.md), [architecture](docs/architecture.md), [data onboarding](docs/data-onboarding.md), and [AWS staging draft](docs/phase-9b.md). Do not deploy until dependency audit and staging verification pass. Legacy inventory migration is opt-in, requires backup and verified units. Terraform apply incurs cost even with services disabled. Existing production is unchanged. 
