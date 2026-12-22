import provinces from "./argentinaProvinces.json" with { type: "json" };

// Cada provincia abre centrada en su capital con zoom de ciudad (12):
// el centroide provincial con zoom 6 mostraba media Argentina.
const normalize = (value) => String(value ?? "").normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
  .replace(/^provincia (de|del)\s+/, "").replace(/\s+/g, " ");
const aliases = {
  caba: "ciudad autonoma de buenos aires",
  "capital federal": "ciudad autonoma de buenos aires",
  "ciudad de buenos aires": "ciudad autonoma de buenos aires",
  "tierra del fuego": "tierra del fuego, antartida e islas del atlantico sur",
};

export function resolveInitialMapLocation(province) {
  const name = normalize(province);
  const match = provinces.find((item) => normalize(item.name) === (aliases[name] ?? name));
  if (!match) return { latitude: -38.5, longitude: -64, zoom: 4, region: null, country: "Argentina", source: "default" };
  return { latitude: match.latitude, longitude: match.longitude, zoom: match.zoom,
    region: match.name, capital: match.capital, country: "Argentina", source: "company" };
}

// Límites [[sur, oeste], [norte, este]] de las ubicaciones válidas, o null si no hay.
// Se ignoran null, vacíos y 0,0 (isla nula), que estirarían la vista hasta el océano.
export function markerBounds(markers) {
  const points = markers.map((m) => [m.latitude, m.longitude].map((v) => (v === null || v === "" ? NaN : Number(v))))
    .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0));
  if (!points.length) return null;
  const lats = points.map((p) => p[0]), lngs = points.map((p) => p[1]);
  return [[Math.min(...lats), Math.min(...lngs)], [Math.max(...lats), Math.max(...lngs)]];
}
