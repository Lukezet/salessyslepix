import { test } from "node:test";
import assert from "node:assert/strict";
import { productThumbnail } from "./productImages.js";

test("a product-level photo is displayed even when the first variant has no images", () => {
  assert.equal(productThumbnail({ images: [{ url: "/doble-bacon.jpg", sort: 0 }], variants: [{ images: [] }] }), "/doble-bacon.jpg");
});
test("default variant takes priority, then product photos, then another enabled variant", () => {
  const product = { images: ["/producto.jpg"], variants: [{ images: ["/otra.jpg"] }, { isDefault: true, images: [{ url: "/principal.jpg" }] }] };
  assert.equal(productThumbnail(product), "/principal.jpg");
  product.variants[1].images = [];
  assert.equal(productThumbnail(product), "/producto.jpg");
  product.images = [];
  assert.equal(productThumbnail(product), "/otra.jpg");
});
test("empty images and disabled variants do not mask valid photos; image order is respected", () => {
  assert.equal(productThumbnail({ variants: [{ images: [] }, { isDisabled: true, images: ["/oculta.jpg"] }, { images: [{ url: " " }, { url: "/segunda.jpg", sort: 2 }, { url: "/primera.jpg", sort: 1 }] }] }), "/primera.jpg");
  assert.equal(productThumbnail({ images: [null, " ", { url: "" }], variants: [] }), null);
  assert.equal(productThumbnail(null), null);
});
