import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { JSDOM } from "jsdom";
import React, { act } from "react";

test("company users enforce ownership, combine roles and confirm account changes", async () => {
  const directory = await mkdtemp(
    fileURLToPath(
      new URL("../../../node_modules/.users-render-", import.meta.url),
    ),
  );
  const browser = new JSDOM(
    '<!doctype html><html><body><header data-app-navbar></header><main id="root"></main></body></html>',
    { url: "http://localhost/purohumo/admin?section=users" },
  );
  browser.window.document.querySelector("header").getBoundingClientRect =
    () => ({ bottom: 64 });
  const previous = new Map();
  let root;
  const calls = [];
  const users = [
    {
      id: 1,
      userName: "Principal",
      email: "principal@example.test",
      roles: ["Admin"],
      isPrimaryAdmin: true,
      isActive: true,
    },
    {
      id: 2,
      userName: "Persona",
      email: "persona@example.test",
      roles: ["Employee"],
      isPrimaryAdmin: false,
      isActive: true,
    },
  ];
  const fixture = {
    session: {
      userId: 1,
      roles: ["Admin"],
      isPrimaryAdmin: true,
      permissions: ["users.manage"],
      logout() {
        calls.push(["logout"]);
      },
    },
    api: {
      async listCompanyUsers() {
        calls.push(["list"]);
        return {
          users: {
            items: structuredClone(users),
            totalCount: users.length,
            totalPages: 1,
          },
          primaryAdminUserId: 1,
        };
      },
      async getAssignableRoles() {
        return [
          {
            name: "Cashier",
            label: "Cajero",
            description: "Opera pedidos y su caja",
            permissions: ["orders.create", "cash.own"],
          },
          {
            name: "Operator",
            label: "Operador",
            description: "Actualiza preparación",
            permissions: ["orders.progress"],
          },
        ];
      },
      async getUserAccessHistory() {
        return [];
      },
      async createCompanyUser(dto) {
        calls.push(["create", dto]);
      },
      async updateCompanyUser(id, dto) {
        calls.push(["update", id, dto]);
      },
      async setCompanyUserActive(id, active) {
        calls.push(["active", id, active]);
        users.find((u) => u.id === id).isActive = active;
      },
      async resetCompanyUserPassword(id, password) {
        calls.push(["reset", id, password]);
      },
      async confirmPrimaryAdmin(id) {
        calls.push(["primary", id]);
      },
    },
  };
  try {
    for (const [key, value] of Object.entries({
      window: browser.window,
      document: browser.window.document,
      navigator: browser.window.navigator,
      IS_REACT_ACT_ENVIRONMENT: true,
      __usersFixture: fixture,
    })) {
      previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
      Object.defineProperty(globalThis, key, {
        value,
        writable: true,
        configurable: true,
      });
    }
    const { createRoot } = await import("react-dom/client");
    const bundle = await build({
      entryPoints: [fileURLToPath(new URL("./UsersPage.jsx", import.meta.url))],
      bundle: true,
      format: "esm",
      platform: "node",
      packages: "external",
      write: false,
      jsx: "automatic",
      plugins: [
        {
          name: "users-fixture",
          setup(builder) {
            builder.onResolve({ filter: /store\/auth$/ }, () => ({
              path: "auth",
              namespace: "fixture",
            }));
            builder.onResolve({ filter: /services\/companyUsers$/ }, () => ({
              path: "api",
              namespace: "fixture",
            }));
            builder.onLoad({ filter: /.*/, namespace: "fixture" }, (args) => ({
              contents:
                args.path === "auth"
                  ? "export const useAuth = selector => selector(globalThis.__usersFixture.session);"
                  : Object.keys(fixture.api)
                      .map(
                        (name) =>
                          `export const ${name} = (...args) => globalThis.__usersFixture.api.${name}(...args);`,
                      )
                      .join("\n"),
              loader: "js",
            }));
          },
        },
      ],
    });
    const path = `${directory}/UsersPage.mjs`;
    await writeFile(path, bundle.outputFiles[0].contents);
    const { default: UsersPage } = await import(pathToFileURL(path).href);
    root = createRoot(document.getElementById("root"));
    const render = async () => {
      await act(async () => root.render(React.createElement(UsersPage)));
    };
    const click = async (text, within = document) => {
      const button = [...within.querySelectorAll("button")].find(
        (b) => b.textContent.trim() === text,
      );
      assert.ok(button, `Missing button ${text}`);
      await act(async () => button.click());
    };
    const input = async (element, value) => {
      assert.ok(element);
      await act(async () => {
        Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          "value",
        ).set.call(element, value);
        element.dispatchEvent(new window.Event("input", { bubbles: true }));
      });
    };

    fixture.session = {
      ...fixture.session,
      roles: ["Manager"],
      permissions: [],
    };
    await render();
    assert.match(document.body.textContent, /Sólo el administrador principal/);
    assert.equal(calls.length, 0);
    fixture.session = {
      ...fixture.session,
      roles: ["Admin"],
      permissions: ["users.manage"],
    };
    await render();
    const principalRow = [...document.querySelectorAll("tbody tr")].find(
      (row) => row.textContent.includes("principal@example.test"),
    );
    assert.ok(principalRow);
    assert.doesNotMatch(
      principalRow.textContent,
      /Desactivar|Restablecer acceso/,
    );
    await click("Nuevo usuario");
    let dialog = document.querySelector('[role="dialog"]');
    assert.equal(dialog.style.top, "64px");
    await input(
      dialog.querySelector('input[autocomplete="name"]'),
      "Nueva persona",
    );
    await input(
      dialog.querySelector('input[type="email"]'),
      "nueva@example.test",
    );
    await input(
      dialog.querySelector('input[type="password"]'),
      "TemporalPassword123",
    );
    await act(async () => {
      dialog
        .querySelectorAll('input[type="checkbox"]')
        .forEach((checkbox) => checkbox.click());
    });
    await act(async () => {
      dialog
        .querySelector("form")
        .dispatchEvent(
          new window.Event("submit", { bubbles: true, cancelable: true }),
        );
    });
    const created = calls.find((c) => c[0] === "create")?.[1];
    assert.deepEqual(created, {
      userName: "Nueva persona",
      email: "nueva@example.test",
      roleNames: ["Cashier", "Operator"],
      password: "TemporalPassword123",
    });
    assert.equal(document.querySelector('[role="dialog"]'), null);
    const workerRow = [...document.querySelectorAll("tbody tr")].find((row) =>
      row.textContent.includes("persona@example.test"),
    );
    await click("Editar", workerRow);
    dialog = document.querySelector('[role="dialog"]');
    assert.equal(dialog.classList.contains("tenant-product"), false);
    const legacyRole = [...dialog.querySelectorAll("label")]
      .find((label) => label.textContent.includes("asignación anterior"))
      .querySelector("input");
    await act(async () => {
      legacyRole.click();
    });
    const operatorRole = [...dialog.querySelectorAll("label")]
      .find((label) => label.textContent.includes("Operador"))
      .querySelector("input");
    await act(async () => {
      operatorRole.click();
    });
    await act(async () => {
      dialog
        .querySelector("form")
        .dispatchEvent(
          new window.Event("submit", { bubbles: true, cancelable: true }),
        );
    });
    assert.deepEqual(
      calls.find((c) => c[0] === "update"),
      [
        "update",
        2,
        {
          userName: "Persona",
          email: "persona@example.test",
          roleNames: ["Operator"],
        },
      ],
    );
    await click("Desactivar");
    assert.equal(
      calls.some((c) => c[0] === "active"),
      false,
    );
    await click("Confirmar", document.querySelector('[role="dialog"]'));
    assert.deepEqual(
      calls.find((c) => c[0] === "active"),
      ["active", 2, false],
    );
    assert.match(document.body.textContent, /Inactivo/);
    await click("Restablecer acceso");
    dialog = document.querySelector('[role="dialog"]');
    await input(
      dialog.querySelector('input[type="password"]'),
      "ReplacementPassword123",
    );
    await act(async () => {
      dialog
        .querySelector("form")
        .dispatchEvent(
          new window.Event("submit", { bubbles: true, cancelable: true }),
        );
    });
    assert.deepEqual(
      calls.find((c) => c[0] === "reset"),
      ["reset", 2, "ReplacementPassword123"],
    );
  } finally {
    if (root) await act(async () => root.unmount());
    browser.window.close();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
    assert.ok(
      directory.startsWith(
        fileURLToPath(
          new URL("../../../node_modules/.users-render-", import.meta.url),
        ),
      ),
    );
    await rm(directory, { recursive: true, force: true });
  }
});
