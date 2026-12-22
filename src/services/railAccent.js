function luminance(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Colores del ítem activo del menú lateral, que va sobre el color primario.
 * Fondo: el primer color entre secundario, acento y texto-sobre-primario con contraste ≥ 3:1 contra el primario.
 * Texto: el primario si contrasta ≥ 4.5:1 con ese fondo; si no, el texto-sobre-primario.
 */
export function navActive(primary, secondary, accent, onPrimary) {
  const bg = [secondary, accent, onPrimary].find((c) => contrast(c, primary) >= 3) ?? onPrimary;
  return { bg, text: contrast(primary, bg) >= 4.5 ? primary : onPrimary };
}
