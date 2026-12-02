# Terrabar Transport V6 Preview

This folder is the source snapshot and isolated deployment configuration for the Cloudflare Worker `terrabar-transport-v6-preview`.

- Source: `src/worker.js` (captured from the currently deployed preview Worker)
- Config: `wrangler.json`
- D1 binding: sandbox only, database ID `3d6746cd-ef52-4129-95c1-6a4b1ee7b8e3`
- No production Worker, production D1, site DNS, or main-branch deployment is configured here.

## Safety
Do not deploy this configuration to `terraba-arash` or use the site's production D1. Do not place tokens or signing keys in this repository. All credentials must be Worker secrets.

## Current staged hardening
The source in this branch includes HMAC-signed, short-lived site assertions with audience/issuer checks and one-time `jti` replay protection, plus city-scoped manager access based on hashed per-city bearer tokens. These code changes are staged in GitHub only; they have not been deployed to Cloudflare or live-tested.

## Required Worker secrets
- `SITE_INTEGRATION_HMAC_SECRET`: shared only between the site's server runtime and this preview Worker; never sent to browsers.
- `CITY_MANAGER_TOKEN_HASHES_JSON`: JSON object mapping canonical city names to SHA-256 hashes of random city-manager tokens.
- `ADMIN_TOKEN`: separate random main-admin token.

No values are committed. The site must sign assertions described in `docs/site-integration-contract.md`.
