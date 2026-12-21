import { Link, NavLink, useParams } from "react-router-dom";
import { useAuth } from "../../store/auth";
import { useGastronomyEnabled } from "../../store/tenantConfig";
import { hasPermission } from "../../services/permissions";
import { GASTRONOMY_TABS } from "../../services/gastronomyRules";

// Visible sólo con el módulo activo en la empresa ya cargada y algún permiso de sus pantallas.
function useGastronomyAccess(slug) {
  const enabled = useGastronomyEnabled();
  const session = useAuth((state) => state);
  const allowed = GASTRONOMY_TABS.some((tab) => hasPermission(session, tab.permission));
  return enabled && allowed && Boolean(slug) ? `/${slug}/gastronomia` : null;
}

export function GastronomyNavLink({ slug, className, onClick }) {
  const href = useGastronomyAccess(slug);
  return href ? <NavLink to={href} className={className} onClick={onClick}>Gastronomía</NavLink> : null;
}

export function GastronomyCard() {
  const { clientSlug } = useParams();
  const href = useGastronomyAccess(clientSlug);
  return href ? <Link to={href} className="admin-glass rounded-2xl p-6 transition hover:-translate-y-0.5 hover:border-sky-300/50">
    <h2 className="text-lg font-bold text-white">Gastronomía</h2>
    <p className="mt-2 text-sm text-slate-300">Mostrador, cocina, caja y reportes de ventas.</p>
    <span className="mt-5 inline-block text-sm font-semibold text-sky-200">Abrir Gastronomía →</span>
  </Link> : null;
}
