const labels = {
  1: "Casa", House: "Casa",
  2: "Departamento", Apartment: "Departamento",
  3: "Terreno", Land: "Terreno",
  4: "Local comercial", Commercial: "Local comercial",
  5: "Oficina", Office: "Oficina",
  6: "Galpón", Warehouse: "Galpón",
  7: "Pileta", Pool: "Pileta",
  8: "Cabaña", Cabin: "Cabaña",
  99: "Otro", Other: "Otro",
};

export function propertyTypeLabel(value) {
  return labels[value] ?? value;
}
