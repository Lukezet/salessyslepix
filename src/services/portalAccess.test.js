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

const open = { ...base, storeInternal: false, features: {} };
const at = (pathname, over = {}) => requiresPortalLogin({ ...open, pathname, ...over });

test("un anónimo ve el login en el lugar en Cobranzas y sus subrutas", () => {
  for (const path of ["/acme/cobranzas", "/acme/cobranzas/", "/acme/cobranzas/prestamos/7", "/ACME/Cobranzas"]) {
    assert.equal(at(path), true, path);
    assert.equal(at(path, { features: { store: true } }), true, path);
  }
  assert.equal(at("/acme/cobranzas-x"), false);
});

test("sin módulos públicos, el inicio del portal pide login a un anónimo", () => {
  for (const path of ["/acme", "/acme/", "/acme/home", "/acme/home/", "/Acme/Home"]) assert.equal(at(path), true, path);
  assert.equal(at("/acme/terms"), false);
  for (const key of ["store", "realEstate", "vehicles"]) assert.equal(at("/acme/home", { features: { [key]: true } }), false, key);
});

test("los casos nuevos no aplican en vista previa, con sesión ni sin empresa en la URL", () => {
  for (const path of ["/acme/home", "/acme/cobranzas"]) {
    assert.equal(at(path, { preview: true }), false);
    assert.equal(at(path, { isAuthenticated: true, empresaSlug: "otra", roles: ["Admin"] }), false);
    assert.equal(at(path, { clientSlug: null }), false);
  }
});

test("un portal interno sigue exigiendo login en vista previa y en cualquier ruta", () => {
  assert.equal(at("/acme/terms", { storeInternal: true, preview: true, features: { store: true } }), true);
});
