import { test } from "node:test";
import assert from "node:assert/strict";
import { serverMessage } from "./companyErrors.js";

test("serverMessage reads the message from any server error shape", () => {
  assert.equal(serverMessage({ message: "a" }), "a");
  assert.equal(serverMessage({ Message: "b" }), "b");
  assert.equal(serverMessage({ error: "c" }), "c");
  assert.equal(serverMessage({ errors: { Name: ["Nombre requerido"] }, title: "Genérico" }), "Nombre requerido");
  assert.equal(serverMessage({ title: "d" }), "d");
});

test("serverMessage returns null when the body has nothing usable", () => {
  for (const data of [undefined, null, "", "<html>", {}, { message: "  " }, { errors: {} }, { message: 5 }]) {
    assert.equal(serverMessage(data), null);
  }
});
