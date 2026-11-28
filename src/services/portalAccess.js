// Un portal de gestión interna sólo se muestra a su propia empresa o a PlatformAdmin.
export function requiresPortalLogin({ storeInternal, isAuthenticated, empresaSlug, clientSlug, roles }) {
  if (!storeInternal) return false;
  if (!isAuthenticated) return true;
  const sameCompany = Boolean(empresaSlug) && empresaSlug.toLowerCase() === (clientSlug ?? "").toLowerCase();
  return !(sameCompany || roles?.includes("PlatformAdmin"));
}
