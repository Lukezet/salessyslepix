// Cobranzas pide el ingreso sin cambiar la URL; también el inicio de un portal sin nada público, que se vería vacío.
function needsLoginPath(pathname, clientSlug, features) {
  const base = `/${clientSlug.toLowerCase()}`;
  const path = pathname.toLowerCase().replace(/\/+$/, "");
  if (path === `${base}/cobranzas` || path.startsWith(`${base}/cobranzas/`)) return true;
  const hasPublicModules = features.store || features.realEstate || features.vehicles;
  return !hasPublicModules && (path === base || path === `${base}/home`);
}

// Un portal de gestión interna sólo se muestra a su propia empresa o a PlatformAdmin.
export function requiresPortalLogin({ storeInternal, isAuthenticated, empresaSlug, clientSlug, roles, pathname = "", features = {}, preview = false }) {
  if (!storeInternal) return !isAuthenticated && Boolean(clientSlug) && !preview && needsLoginPath(pathname, clientSlug, features);
  if (!isAuthenticated) return true;
  const sameCompany = Boolean(empresaSlug) && empresaSlug.toLowerCase() === (clientSlug ?? "").toLowerCase();
  return !(sameCompany || roles?.includes("PlatformAdmin"));
}
