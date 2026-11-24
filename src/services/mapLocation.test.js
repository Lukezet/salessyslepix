import test from "node:test";
import assert from "node:assert/strict";
import provinces from "./argentinaProvinces.json" with { type: "json" };
import { resolveInitialMapLocation } from "./mapLocation.js";

test("cada provincia registrada tiene una vista local sin navegador ni red", () => {
  assert.equal(provinces.length, 24);
  for (const province of provinces) {
    const view = resolveInitialMapLocation(province.name);
    assert.equal(view.source, "company");
    assert.equal(view.region, province.name);
    assert.ok(view.latitude < -20 && view.latitude > -56);
    assert.ok(view.longitude < -53 && view.longitude > -74);
  }
});

test("la vista inicial se centra en la capital provincial con zoom de ciudad", () => {
  const sanJuan = resolveInitialMapLocation("San Juan");
  assert.equal(sanJuan.capital, "San Juan");
  assert.ok(Math.abs(sanJuan.latitude - -31.537) < 0.05 && Math.abs(sanJuan.longitude - -68.536) < 0.05);
  for (const province of provinces) {
    const view = resolveInitialMapLocation(province.name);
    assert.ok(view.capital, `${province.name} sin capital`);
    assert.equal(view.zoom, 12);
  }
});

test("acepta acentos, espacios, prefijo y nombres habituales", () => {
  assert.deepEqual(resolveInitialMapLocation(" Provincia de CORDOBA "), resolveInitialMapLocation("Córdoba"));
  assert.deepEqual(resolveInitialMapLocation("CABA"), resolveInitialMapLocation("Capital Federal"));
  assert.notDeepEqual(resolveInitialMapLocation("Buenos Aires"), resolveInitialMapLocation("CABA"));
  assert.equal(resolveInitialMapLocation("Tierra del Fuego").source, "company");
});

test("una provincia desconocida usa Argentina y no conserva otra empresa", () => {
  resolveInitialMapLocation("Córdoba");
  for (const value of [null, undefined, "", "Desconocida"]) {
    const view = resolveInitialMapLocation(value);
    assert.equal(view.source, "default");
    assert.equal(view.region, null);
    assert.equal(view.zoom, 4);
  }
  assert.equal(resolveInitialMapLocation("Mendoza").region, "Mendoza");
});
