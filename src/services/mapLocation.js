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
