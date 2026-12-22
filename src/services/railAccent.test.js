import { test } from "node:test";
import assert from "node:assert/strict";
import { navActive } from "./railAccent.js";

// [primario, secundario, acento, onPrimary] → fondo del ítem activo
const cases = {
  PuroHumo: [["#030201", "#F97200", "#000000", "#FFFFFF"], "#F97200"],
  Lepix: [["#FACC15", "#262626", "#eab308", "#171717"], "#262626"],
  Legati: [["#EDEBE7", "#42051A", "#000000", "#171717"], "#42051A"],
  "D'Orazio": [["#D70003", "#FFFFFF", "#000000", "#FFFFFF"], "#FFFFFF"],
  Crear: [["#BACBDE", "#020A53", "#000000", "#171717"], "#020A53"],
};

for (const [name, [colors, bg]] of Object.entries(cases)) {
  test(`ítem activo de ${name}`, () => {
    assert.equal(navActive(...colors).bg, bg);
  });
}

test("texto: primario si contrasta ≥ 4.5:1, si no el texto sobre primario", () => {
  assert.equal(navActive(...cases.PuroHumo[0]).text, "#030201");
  assert.equal(navActive("#666666", "#000000", "#000000", "#FFFFFF").text, "#FFFFFF");
});
