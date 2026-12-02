import assert from "node:assert/strict";

const base = process.env.TERRABAR_TRANSPORT_PREVIEW_URL || "https://terrabar-transport-v6-preview.rahavard.workers.dev";
const checks = [
  ["health", "GET", "/health", undefined, 200],
  ["driver home", "GET", "/", undefined, 200],
  ["OTP send stays delegated to site", "POST", "/api/auth/send-otp", {}, 410],
  ["OTP verify stays delegated to site", "POST", "/api/auth/verify-otp", {}, 410],
  ["password login stays disabled in Worker", "POST", "/api/auth/login", {}, 410],
  ["legacy driver registration stays disabled", "POST", "/api/auth/register-driver", {}, 410],
  ["site session handoff requires preview secret", "POST", "/api/site/driver-session", {}, 503],
  ["invoice sync requires signed assertion and secret", "POST", "/api/site/invoices", { invoices: [] }, 503],
  ["city manager route is closed without token", "GET", "/api/city-manager/driver-applications", undefined, 401],
  ["driver dashboard is closed without session", "GET", "/api/driver/dashboard", undefined, 401],
  ["buyer tracking is closed without session", "GET", "/api/buyer/tracking", undefined, 401],
];

for (const [name, method, path, body, expected] of checks) {
  const response = await fetch(new URL(path, base), {
    method,
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
  const text = await response.text();
  assert.equal(response.status, expected, `${name}: expected HTTP ${expected}, received ${response.status}: ${text.slice(0, 300)}`);
  if (path === "/health") {
    const health = JSON.parse(text);
    assert.equal(health.service, "terrabar-transport-v6-preview");
    assert.equal(health.mode, "isolated-sandbox");
    assert.equal(health.onlinePayments, false);
  }
  if (path === "/") assert.match(text, /خانه رانندگان ترابار/);
  console.log(`PASS ${name}: HTTP ${response.status}`);
}
console.log(`Preview smoke tests passed: ${checks.length} checks against ${base}`);
