import { Link, NavLink, Navigate, Outlet, useLocation, useParams } from "react-router-dom";
import { useAuth } from "../../store/auth";
import { useCollectionsEnabled } from "../../store/tenantConfig";
import { hasPermission } from "../../services/permissions";
import { COLLECTIONS_TABS } from "../../services/collectionsRules";
import "../Gastronomy/gastronomy.css";

export default function CollectionsLayout() {
  const { clientSlug } = useParams();
  const { pathname } = useLocation();
  const session = useAuth((state) => state);
  const enabled = useCollectionsEnabled(session.isAuthenticated);
  const canCollect = hasPermission(session, "collections.collect");
  const canManage = hasPermission(session, "collections.manage");

  const base = `/${clientSlug}/cobranzas`;
  const rest = pathname.replace(/\/$/, "").slice(base.length);
  const managerOnly = rest === "" || /\/(nuevo|editar|duplicar|avisos)$/.test(rest);
  const tabs = COLLECTIONS_TABS.filter((tab) => hasPermission(session, tab.permission));

  let body;
  if (enabled === null) body = <p role="status">Cargando…</p>;
  else if (!enabled) body = <p role="alert">El módulo Cobranzas no está activo para esta empresa.</p>;
  else if (!canCollect) body = <p role="alert">No tenés permiso para usar Cobranzas.</p>;
  else if (managerOnly && !canManage) return <Navigate to={`${base}/cobrar`} replace />;
  else body = <Outlet key={pathname} context={{ base, canManage }} />;

  return <div className="gx tenant-product tenant-admin"><section className="admin-premium"><div className="admin-shell space-y-4">
    {enabled && <nav aria-label="Cobranzas" className="flex flex-wrap gap-1 border-b border-slate-300 lg:hidden">
      {tabs.map((tab) => <NavLink key={tab.label} end to={tab.key ? `${base}/${tab.key}` : base} className="gx-tab">{tab.label}</NavLink>)}
    </nav>}
    {body}
    {enabled === false && <Link className="underline" to={`/${clientSlug}/home`}>Volver al inicio</Link>}
  </div></section></div>;
}
