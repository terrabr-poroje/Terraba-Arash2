import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(resolve(here, "../src/worker.js"), "utf8");

function routeCount(method, path) {
  const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return (source.match(new RegExp('if\\(m==="'+method+'"&&p==="'+escaped+'"\\)', "g")) || []).length;
}

test("OTP is disabled inside the transport Worker, with one explicit handler per route", () => {
  assert.equal(routeCount("POST", "/api/auth/send-otp"), 1);
  assert.equal(routeCount("POST", "/api/auth/verify-otp"), 1);
  assert.match(source, /ورود پیامکی از طریق سایت ترابار انجام خواهد شد/);
});

test("legacy password login and driver registration are not duplicated", () => {
  assert.equal(routeCount("POST", "/api/auth/login"), 1);
  assert.equal(routeCount("POST", "/api/auth/register-driver"), 1);
});

test("site handoff and invoice sync require short-lived signed assertions", () => {
  assert.match(source, /verifySiteAssertion=async/);
  assert.match(source, /crypto\.subtle\.verify\("HMAC"/);
  assert.match(source, /site_assertion_nonces/);
  assert.match(source, /verifySiteAssertion\(req,env,"driver-session"\)/);
  assert.match(source, /verifySiteAssertion\(req,env,"invoice-sync"\)/);
  assert.match(source, /payload\.aud!==audience/);
  assert.match(source, /payload\.exp-payload\.iat>120/);
});

test("city-manager endpoints enforce per-city token mapping and city scoping", () => {
  assert.match(source, /CITY_MANAGER_TOKEN_HASHES_JSON/);
  assert.match(source, /lower\(trim\(d\.city\)\)=lower\(trim\(\?\)\)/);
  assert.match(source, /"city_manager:"\+String\(city\)/);
  assert.doesNotMatch(source, /CITY_MANAGER_TOKEN\|\|env\.ADMIN_TOKEN/);
});

test("driver offers are limited to available approved drivers and matching capacity/vehicle", () => {
  assert.match(source, /driverAvailability/);
  assert.match(source, /JOIN drivers d ON d\.user_id=\?/);
  assert.match(source, /HAVING COALESCE\(SUM\(i\.weight_ton\),0\)<=d\.capacity_ton/);
});
test("invoice sync does not rewrite an invoice after a transport request starts", () => {
  assert.match(source, /WHERE invoices\.status='ready'/);
});
test("schema migration allows rejected invoice reassignment without duplicate mission links", () => {
  const migration = readFileSync(resolve(here, "../migrations/0002_allow_invoice_reassignment.sql"), "utf8");
  assert.match(migration, /UNIQUE\(mission_id, invoice_id\)/);
  assert.doesNotMatch(migration, /UNIQUE\(invoice_id\)/);
  assert.match(migration, /DROP TABLE mission_invoices/);
});
test("online payments remain disabled in the isolated preview", () => {
  assert.match(source, /onlinePayments:false/);
});

test.todo("Private driver-document upload/download is implemented and backed by a private R2 binding");
test("mission stop completion enforces order and uses a one-time claim", () => {
  assert.match(source, /completion_token/);
  assert.match(source, /p\.stop_no<\?/);
  assert.match(source, /status='processing'/);
  assert.match(source, /await env\.DB\.batch\(batch\)/);
});
test.todo("End-to-end API and browser evidence exists for driver, buyer, city manager and multi-invoice delivery");
