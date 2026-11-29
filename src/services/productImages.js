function firstImage(images) {
  if (!Array.isArray(images)) return null;
  return images.map((image, index) => ({
    url: typeof image === "string" ? image.trim() : image?.url?.trim(),
    sort: Number.isFinite(image?.sort) ? image.sort : index,
  })).filter(image => image.url).sort((a, b) => a.sort - b.sort)[0]?.url ?? null;
}

export function productThumbnail(product) {
  const variants = Array.isArray(product?.variants) ? product.variants.filter(v => !v.isDisabled) : [];
  return firstImage(variants.find(v => v.isDefault)?.images)
    ?? firstImage(product?.images)
    ?? variants.map(v => firstImage(v.images)).find(Boolean)
    ?? null;
}
