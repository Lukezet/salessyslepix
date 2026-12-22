import { test } from "node:test";
import assert from "node:assert/strict";
import { COMPANY_ROLES, PERMISSION_LABELS, ROLE_LABELS, hasPermission } from "./permissions.js";

test("UI uses explicit server permissions without escalating a role or ownership flag", () => {
  assert.equal(hasPermission({ roles: ["Admin"], isPrimaryAdmin: true, permissions: [] }, "users.manage"), false);
  assert.equal(hasPermission({ roles: ["Cashier"], permissions: ["orders.edit"] }, "orders.edit"), true);
  assert.equal(hasPermission({ roles: ["Cashier"], permissions: ["orders.edit"] }, "orders.cancel"), false);
  assert.equal(hasPermission({ roles: ["Admin"] }, "users.manage"), false);
  assert.equal(hasPermission({ roles: ["Employee"] }, "inventory.adjust"), false);
});

test("el Cobrador es un rol de empresa con etiquetas en español", () => {
  assert.ok(COMPANY_ROLES.includes("Collector"));
  assert.equal(ROLE_LABELS.Collector, "Cobrador");
  assert.equal(PERMISSION_LABELS["collections.collect"], "Ver préstamos y registrar cobros");
  assert.equal(PERMISSION_LABELS["collections.manage"], "Administrar préstamos y clientes");
  assert.equal(hasPermission({ roles: ["Collector"], permissions: ["collections.collect"] }, "collections.manage"), false);
});
