import { test } from "node:test";
import assert from "node:assert/strict";
import { requiresPortalLogin } from "./portalAccess.js";

const base = { storeInternal: true, isAuthenticated: false, empresaSlug: null, clientSlug: "acme", roles: [] };

test("un portal no interno nunca exige login", () => {
  assert.equal(requiresPortalLogin({ ...base, storeInternal: false }), false);
});

test("un portal interno exige login a anónimos y a usuarios de otra empresa", () => {
  assert.equal(requiresPortalLogin(base), true);
  assert.equal(requiresPortalLogin({ ...base, isAuthenticated: true, empresaSlug: "otra", roles: ["Admin"] }), true);
});

test("un portal interno deja pasar a la misma empresa sin distinguir mayúsculas y a PlatformAdmin", () => {
  assert.equal(requiresPortalLogin({ ...base, isAuthenticated: true, empresaSlug: "ACME" }), false);
  assert.equal(requiresPortalLogin({ ...base, isAuthenticated: true, empresaSlug: null, roles: ["PlatformAdmin"] }), false);
});

test("sin sesión autenticada los roles no abren el portal interno", () => {
  assert.equal(requiresPortalLogin({ ...base, empresaSlug: "acme", roles: ["PlatformAdmin"] }), true);
});
