import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useParams } from "react-router-dom";
import { useAuth } from "../../store/auth";
import { useGastronomyEnabled, useTenantConfig } from "../../store/tenantConfig";
import { hasPermission } from "../../services/permissions";
import PrintArea from "./PrintArea";
import { DEFAULT_PAYMENT_SETTINGS, GASTRONOMY_TABS, getPaymentSettings } from "../../services/gastronomy";
import "./gastronomy.css";

export default function GastronomyLayout() {
  const { clientSlug } = useParams();
  const { pathname } = useLocation();
  const session = useAuth((state) => state);
  const enabled = useGastronomyEnabled(session.isAuthenticated);
  const company = useTenantConfig((state) => state.config?.name ?? "");
  const [job, setJob] = useState(null);
  const print = useCallback((kind, data) => setJob({ kind, data }), []);
  useEffect(() => { if (job) window.print(); }, [job]);
  const canCollect = hasPermission(session, "payments.collect");
  const [paymentSettings, setPaymentSettings] = useState(); // undefined: cargando
  useEffect(() => {
    if (enabled && canCollect) getPaymentSettings().then(setPaymentSettings, () => setPaymentSettings(DEFAULT_PAYMENT_SETTINGS));
  }, [enabled, canCollect]);

  const base = `/${clientSlug}/gastronomia`;
  const tabs = GASTRONOMY_TABS.filter((tab) => hasPermission(session, tab.permission));
  const current = GASTRONOMY_TABS.find((tab) => pathname.replace(/\/$/, "") === (tab.key ? `${base}/${tab.key}` : base));
  const allowed = current && tabs.includes(current);

  let body;
  if (enabled === null) body = <p role="status">Cargando…</p>;
  else if (!enabled) body = <p role="alert">El módulo Gastronomía no está activo para esta empresa.</p>;
  else if (!tabs.length || !current) body = <p role="alert">No tenés permiso para usar Gastronomía.</p>;
  else if (!allowed) return <Navigate to={tabs[0].key ? `${base}/${tabs[0].key}` : base} replace />;
  else body = <Outlet context={{ print, paymentSettings: canCollect ? paymentSettings : DEFAULT_PAYMENT_SETTINGS, setPaymentSettings }} />;

  return <div className="gx tenant-product tenant-admin"><section className="admin-premium"><div className="admin-shell space-y-4">
    {enabled && <nav aria-label="Gastronomía" className="flex flex-wrap gap-1 border-b border-slate-300 lg:hidden">
      {tabs.map((tab) => <NavLink key={tab.label} end to={tab.key ? `${base}/${tab.key}` : base} className="gx-tab">{tab.label}</NavLink>)}
    </nav>}
    {body}
    {!enabled && <Link className="underline" to={`/${clientSlug}/home`}>Volver al inicio</Link>}
    <PrintArea job={job} company={company} />
  </div></section></div>;
}
