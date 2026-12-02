# Terrabar site ↔ transport preview integration contract

This is a server-to-server contract for the preview only. Do not put the HMAC secret in browser JavaScript, HTML, mobile apps, or a public repository.

## HMAC assertion format

Headers:
- `x-terrabar-assertion`: base64url-encoded UTF-8 JSON payload
- `x-terrabar-signature`: base64url-encoded HMAC-SHA256 over the exact ASCII assertion string

Canonical payload fields:
```json
{
  "iss": "terrabar.ir",
  "aud": "driver-session",
  "sub": "stable-site-user-id",
  "role": "driver",
  "phone": "09xxxxxxxxx",
  "fullName": "Driver Full Name",
  "iat": 1796200000,
  "exp": 1796200060,
  "jti": "cryptographically-random-one-time-id"
}
```

- `iat` and `exp` are Unix seconds. Maximum assertion lifetime is 120 seconds.
- `jti` must be unique per request. The Worker persists it in D1 and rejects reuse.
- `aud` must be exactly `driver-session` for `POST /api/site/driver-session`.
- For invoice synchronization, `aud` must be exactly `invoice-sync` for `POST /api/site/invoices`. Use a service subject and role `system`; do not include user credentials.
- The Worker verifies HMAC-SHA256 using `SITE_INTEGRATION_HMAC_SECRET`.

## Node.js server-side signing example

```js
import { createHmac, randomUUID } from "node:crypto";

function base64url(value) {
  return Buffer.from(value).toString("base64url");
}

function signTerrabarAssertion(payload, secret) {
  const assertion = base64url(JSON.stringify(payload));
  const signature = createHmac("sha256", secret)
    .update(assertion, "ascii")
    .digest("base64url");
  return {
    "x-terrabar-assertion": assertion,
    "x-terrabar-signature": signature,
  };
}

const now = Math.floor(Date.now() / 1000);
const headers = signTerrabarAssertion({
  iss: "terrabar.ir",
  aud: "driver-session",
  sub: authenticatedUser.id,
  role: "driver",
  phone: authenticatedUser.phone,
  fullName: authenticatedUser.fullName,
  iat: now,
  exp: now + 60,
  jti: randomUUID(),
}, process.env.TERRABAR_TRANSPORT_HMAC_SECRET);
```

The site server must verify its own authenticated session and driver role before generating this assertion. Never accept `sub`, `role`, or phone from browser-supplied request data.

## City manager token map

Generate a high-entropy random bearer token separately for each city manager. Store only its SHA-256 hex digest in `CITY_MANAGER_TOKEN_HASHES_JSON`, for example:

```json
{
  "کرج": "<sha256-hex-of-karaj-manager-token>",
  "تهران": "<sha256-hex-of-tehran-manager-token>"
}
```

Give each manager only their own raw token through a secure channel. The Worker filters every city-manager list and review operation by the configured city. `ADMIN_TOKEN` remains a separate global main-admin credential.

## Remaining integration prerequisites
- Provision secrets securely in Cloudflare preview Worker.
- Add the city manager identity mapping and test city isolation.
- Add private document storage and authenticated upload/download.
- Verify invoice field mapping and delivery-code hash generation on the site server.
- Test iframe messaging and session lifecycle; do not pass the site's own session cookie to the Worker.
- Run live API and browser tests against the preview before any production discussion.
