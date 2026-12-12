// Generic synthetic response-contract fixture. Not a production adapter.
// Evidence must be obtained by trusted transport code, never from model text.
// A provider's model field is metadata, not cryptographic model attestation.
// Cost flags in these fixtures are mocked; no API request is made.
import test from 'node:test';
import assert from 'node:assert/strict';
function gate(expected, evidence) {
  if (!expected || typeof expected.provider !== "string" || !expected.provider || typeof expected.model !== "string" || !expected.model) return "INVALID_EXPECTATION";
  if (!evidence || evidence.status !== 200) return "UPSTREAM_ERROR";
  if (evidence.routeProvider !== expected.provider || evidence.routeModel !== expected.model) return "ROUTE_MISMATCH";
  if (evidence.cached !== false) return "CACHE_OR_UNKNOWN";
  if (evidence.attempts !== 1) return "ATTEMPTS_OR_UNKNOWN";
  if (evidence.origin !== "direct-provider-response" || !evidence.upstreamModel) return "ORIGIN_UNVERIFIED";
  if (evidence.upstreamModel !== expected.model) return "UPSTREAM_MODEL_MISMATCH";
  if (evidence.freeTierVerified !== true || evidence.paidFallbackDisabled !== true) return "COST_POLICY_UNVERIFIED";
  if (typeof evidence.text !== "string" || !evidence.text.trim()) return "EMPTY_RESPONSE";
  return "ACCEPT_METADATA_ONLY";
}
const expected={"provider":"fixture-provider","model":"fixture-model"};
const base={"status":200,"routeProvider":"fixture-provider","routeModel":"fixture-model","cached":false,"attempts":1,"origin":"direct-provider-response","upstreamModel":"fixture-model","freeTierVerified":true,"paidFallbackDisabled":true,"text":"synthetic"};
const cases=[
  [
    "matching metadata",
    {},
    "ACCEPT_METADATA_ONLY"
  ],
  [
    "provider substitution",
    {
      "routeProvider": "other"
    },
    "ROUTE_MISMATCH"
  ],
  [
    "model substitution",
    {
      "routeModel": "other"
    },
    "ROUTE_MISMATCH"
  ],
  [
    "missing route",
    {
      "routeModel": null
    },
    "ROUTE_MISMATCH"
  ],
  [
    "cached result",
    {
      "cached": true
    },
    "CACHE_OR_UNKNOWN"
  ],
  [
    "unknown cache",
    {
      "cached": null
    },
    "CACHE_OR_UNKNOWN"
  ],
  [
    "retry or fallback",
    {
      "attempts": 2
    },
    "ATTEMPTS_OR_UNKNOWN"
  ],
  [
    "unknown attempts",
    {
      "attempts": null
    },
    "ATTEMPTS_OR_UNKNOWN"
  ],
  [
    "router-only metadata",
    {
      "origin": "router"
    },
    "ORIGIN_UNVERIFIED"
  ],
  [
    "missing upstream model",
    {
      "upstreamModel": null
    },
    "ORIGIN_UNVERIFIED"
  ],
  [
    "upstream model mismatch",
    {
      "upstreamModel": "other"
    },
    "UPSTREAM_MODEL_MISMATCH"
  ],
  [
    "unknown price",
    {
      "freeTierVerified": false
    },
    "COST_POLICY_UNVERIFIED"
  ],
  [
    "paid fallback",
    {
      "paidFallbackDisabled": false
    },
    "COST_POLICY_UNVERIFIED"
  ],
  [
    "empty answer",
    {
      "text": "  "
    },
    "EMPTY_RESPONSE"
  ],
  [
    "quota exceeded",
    {
      "status": 429
    },
    "UPSTREAM_ERROR"
  ],
  [
    "provider error",
    {
      "status": 503
    },
    "UPSTREAM_ERROR"
  ]
];
for (const [name,delta,want] of cases) test(name,()=>assert.equal(gate(expected,{...base,...delta}),want));
