import { test } from "node:test";
import assert from "node:assert/strict";
import { validateNewPassword, readResetToken } from "./passwordRules.js";

test("rechaza contraseñas de menos de 12 caracteres", () => {
  assert.equal(validateNewPassword("corta", "corta"), "La nueva contraseña debe tener al menos 12 caracteres.");
});

test("rechaza confirmaciones que no coinciden", () => {
  assert.equal(validateNewPassword("una-clave-larga-1", "una-clave-larga-2"), "Las contraseñas nuevas no coinciden.");
});

test("acepta una contraseña válida confirmada", () => {
  assert.equal(validateNewPassword("una-clave-larga-1", "una-clave-larga-1"), "");
});

test("lee el token de la query y devuelve cadena vacía si falta", () => {
  assert.equal(readResetToken("?token=abc123"), "abc123");
  assert.equal(readResetToken(""), "");
});
