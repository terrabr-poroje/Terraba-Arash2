# Transport V6 Preview — Finalization Runbook
Date: 2026-12-02
Scope: isolated preview only. This runbook does not authorize production changes.

## Current verified state
- Draft PR: https://github.com/terrabr-poroje/Terraba-Arash2/pull/2
- Preview Worker: terrabar-transport-v6-preview
- Preview URL: https://terrabar-transport-v6-preview.rahavard.workers.dev/
- Preview health URL: https://terrabar-transport-v6-preview.rahavard.workers.dev/health
- Preview D1: 3d6746cd-ef52-4129-95c1-6a4b1ee7b8e3
- Worker version previously deployed: 11 (verify before every test run)
- Production site, production Worker, production D1, DNS and main branch remain out of scope.

## Live blockers confirmed on 2026-12-02
1. R2 is not enabled for the account. Cloudflare GET /accounts/{account_id}/r2/buckets returns HTTP 403, error 10042: "Please enable R2 through the Cloudflare Dashboard." Do not retry bucket creation until R2 is enabled in the Dashboard and any pricing/terms are reviewed.
2. Worker secret metadata currently returns an empty list. The following preview-only values still need secure provisioning:
   - SITE_INTEGRATION_HMAC_SECRET
   - CITY_MANAGER_TOKEN_HASHES_JSON
   - ADMIN_TOKEN
   Never commit these values, print them in logs, or place them in this document.
3. Site-side signed assertion issuer and invoice sync integration have not been implemented/verified in the production site. No production integration is authorized by this runbook.
4. Browser/API end-to-end evidence with synthetic identities is still missing.

## R2 setup gate (preview only)
After the account owner explicitly enables R2 in the Cloudflare Dashboard:
- Confirm the account's R2 availability and review any applicable pricing before creating resources.
- Decide the appropriate data jurisdiction/location before bucket creation; do not guess.
- Create a dedicated private preview bucket (suggested name: terrabar-driver-docs-preview).
- Do not enable public r2.dev access or attach a public custom domain.
- Bind the bucket only to terrabar-transport-v6-preview, never to the production Worker.
- Enforce authenticated upload/download through the Worker. Use opaque object keys; do not expose object keys as public URLs.
- Validate file size, allowed MIME types, file signatures, and ownership/driver association. Reject path traversal and unexpected content.
- Keep metadata in D1 separate from binary objects. Store only opaque object key, content type, byte size, checksum, uploader, owner, and timestamps.
- Use short-lived authenticated download responses; do not make the bucket public.
- Add tests for unauthorized access, cross-driver access, invalid MIME/signature, oversized files, duplicate uploads, and missing objects.
- Define retention/deletion policy before accepting real identity documents.

## Secret provisioning gate (preview only)
- Generate independent, high-entropy values outside GitHub source control.
- Configure secrets only on terrabar-transport-v6-preview using Cloudflare's secret-binding mechanism.
- CITY_MANAGER_TOKEN_HASHES_JSON must contain hashes, not plaintext manager tokens, and must preserve city scoping.
- Provision test-only manager and admin credentials; never reuse production credentials.
- Verify only secret binding names/metadata after setup. Never read back or echo secret values.
- Rotate and revoke preview secrets after test completion if they are no longer needed.

## Required end-to-end acceptance tests
Use synthetic accounts and preview-only data:
1. Site assertion: valid issuer/audience/role accepted; expired, wrong audience, wrong role, bad signature, and replayed JTI rejected.
2. Driver onboarding: application submitted, documents uploaded privately, manager review recorded, and driver availability toggled.
3. City isolation: city manager can view/review only assigned city; another city's records are inaccessible; global admin remains separately authorized.
4. Fare negotiation: driver offer, buyer response, counter-offer, acceptance, rejection, and timeout behavior.
5. Contention: two drivers attempt the same invoice; only one active assignment is accepted; rejected invoice can be reassigned to another mission.
6. Multi-invoice mission: multiple invoices and pickup/delivery stops preserve ordering and independent completion; duplicate stop completion is rejected.
7. Vehicle eligibility: unsuitable vehicle type/capacity and unavailable drivers cannot receive/accept offers.
8. Buyer tracking: only the authorized buyer can see the relevant mission status; unauthenticated and unrelated buyers are rejected.
9. Failure handling: missing invoice, invalid state transition, duplicate webhook/request, and D1/R2 transient failures are handled without corrupting mission state.
10. Audit: all privileged actions record the actual actor, city scope, target, and timestamp without storing credentials or document contents.

## Release gates before any production integration recommendation
- [ ] R2 private storage configured and security tests pass, or a reviewed equivalent private object-storage design is implemented.
- [ ] Preview-only secrets provisioned and assertion tests pass.
- [ ] Site-side integration contract implemented in a separate, reviewable change.
- [ ] All end-to-end acceptance tests pass with recorded evidence.
- [ ] Production data and role boundaries independently reviewed.
- [ ] Rollback procedure and migration compatibility verified.
- [ ] Separate production integration PR reviewed and explicitly approved.
- [ ] Production rollout plan includes monitoring, rollback, and no payment/settlement behavior changes.

## Explicit non-goals
- No merge of the preview PR into main.
- No deployment to the production Worker or connection to terrabar.ir.
- No production DNS, D1, secrets, account roles, payments, or settlement changes.
- No public exposure of driver identity documents.
