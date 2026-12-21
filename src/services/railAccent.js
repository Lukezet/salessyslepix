const RAIL_BG = "#1d1d1f";

function luminance(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastOnRail(hex) {
  const [a, b] = [luminance(hex), luminance(RAIL_BG)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

/** Primer color de marca (primario, secundario, acento) con contraste ≥ 3:1 sobre el riel; si no, blanco. */
export function railAccent(...colors) {
  return colors.find((c) => contrastOnRail(c) >= 3) ?? "#ffffff";
}
