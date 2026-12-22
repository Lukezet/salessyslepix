// Si no trae 'Z' ni offset, asumimos que es UTC y le agregamos 'Z'
export const parseUtc = (iso) => new Date(/[zZ]|[+-]\d{2}:\d{2}$/.test(iso) ? iso : iso + "Z");

export const formatDateTime = (iso, opts = {}) => {
  if (!iso) return "";
  const d = parseUtc(iso);

  return new Intl.DateTimeFormat("es-AR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Argentina/San_Juan",
    ...opts,
  }).format(d);
};