import { test } from "node:test";
import assert from "node:assert/strict";
import { hasPermission } from "./permissions.js";

test("UI uses explicit server permissions without escalating a role or ownership flag", () => {
  assert.equal(hasPermission({ roles: ["Admin"], isPrimaryAdmin: true, permissions: [] }, "users.manage"), false);
  assert.equal(hasPermission({ roles: ["Cashier"], permissions: ["orders.edit"] }, "orders.edit"), true);
  assert.equal(hasPermission({ roles: ["Cashier"], permissions: ["orders.edit"] }, "orders.cancel"), false);
  assert.equal(hasPermission({ roles: ["Admin"] }, "users.manage"), false);
  assert.equal(hasPermission({ roles: ["Employee"] }, "inventory.adjust"), false);
});
