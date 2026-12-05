import assert from "node:assert/strict";
import test from "node:test";
import { hasLocationCoordinates, toLocationPayload } from "./publicationLocation.js";

const base = { street: "Mitre", streetNumber: "", locality: "", province: "", addressLatitude: null, addressLongitude: null, pinLatitude: null, pinLongitude: null };

test("sin coordenadas no es ubicable", () => {
  assert.equal(hasLocationCoordinates(base), false);
});
test("pin o dirección alcanzan", () => {
  assert.equal(hasLocationCoordinates({ ...base, pinLatitude: -31.5, pinLongitude: -68.5 }), true);
  assert.equal(hasLocationCoordinates({ ...base, addressLatitude: -31.5, addressLongitude: -68.5 }), true);
});
test("el payload usa street y deja vacíos como null", () => {
  assert.deepEqual(toLocationPayload({ ...base, pinLatitude: 1, pinLongitude: 2 }), {
    street: "Mitre", streetNumber: null, locality: null, province: null,
    addressLatitude: null, addressLongitude: null, pinLatitude: 1, pinLongitude: 2,
  });
});
test("si no hay street usa address y conserva ambos pares", () => {
  assert.deepEqual(toLocationPayload({ ...base, street: "", address: "Mitre 100", streetNumber: "100", locality: "Capital", province: "San Juan", addressLatitude: 3, addressLongitude: 4, pinLatitude: 1, pinLongitude: 2 }), {
    street: "Mitre 100", streetNumber: "100", locality: "Capital", province: "San Juan",
    addressLatitude: 3, addressLongitude: 4, pinLatitude: 1, pinLongitude: 2,
  });
});
