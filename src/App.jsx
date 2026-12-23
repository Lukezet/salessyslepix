import { useCart } from "./store/cart";
import { Link, Outlet, useLocation, useParams } from "react-router-dom";
import { useEffect, useLayoutEffect } from "react";
import Navbar from "./components/Navbar";
import { FloatingGuide } from "./components/guides/GuideButton";
import { useAuth } from "./store/auth";
import { useTenantBranding, useTenantConfig } from "./store/tenantConfig";
import TenantBranding from "./components/tenant/TenantBranding";
import PortalLoginPage from "./pages/PortalLoginPage";
import { isVisitorPreview } from "./utils/visitorPreview";
import LoginForm from "./components/auth/LoginForm";
import { requiresPortalLogin } from "./services/portalAccess";

export default function App() {
  const location = useLocation();
  const { clientSlug = null } = useParams();
  const cartScope = useCart(state => state.scope);
  const configSlug = useTenantConfig(state => state.config?.slug);
  const targetCartScope = (clientSlug || configSlug || "").trim().toLowerCase() || null;
  useLayoutEffect(() => { useCart.getState().setScope(targetCartScope); }, [targetCartScope]);
  const isPortalEntry = location.pathname === "/";
  const tenantConfig = useTenantConfig((state) => state.config);
  const tenantIsLoaded = useTenantConfig((state) => state.isLoaded);
  const tenantName = tenantConfig?.name ?? "";
  const sessionContext = useAuth((state) => state.sessionContext);
  const isAuthenticated = useAuth((state) => state.isAuthenticated);
  const roles = useAuth((state) => state.roles);
  const empresaSlug = useAuth((state) => state.empresaSlug);
  const features = useTenantConfig((state) => state.features);
  const mustChangePassword = useAuth((state) => state.mustChangePassword);
  const authInitialized = useAuth((state) => state.initialized);

  useEffect(() => {
    const previewMode = isVisitorPreview(window.location.search);
    if (!previewMode) useAuth.getState().initFromStorage(clientSlug);
    useTenantConfig.getState().load(clientSlug);
  }, [clientSlug]);

  if (isPortalEntry) return <><TenantBranding /><PortalLoginPage /></>;
  const isPublicTenantReady = !clientSlug || (
    tenantIsLoaded &&
    tenantConfig?.slug?.toLowerCase() === clientSlug.toLowerCase()
  );

  // Nunca mostramos la paleta por defecto de LePix mientras se resuelve la
  // empresa de la URL: una marca equivocada, aunque sea por un instante,
  // hace parecer que el portal pertenece a otro cliente.
  if (cartScope !== targetCartScope || !isPublicTenantReady || (!isVisitorPreview(location.search) && (!authInitialized || sessionContext !== clientSlug))) {
    return <PublicPortalSkeleton />;
  }

  if (requiresPortalLogin({ storeInternal: features.storeInternal, isAuthenticated, empresaSlug, clientSlug, roles, pathname: location.pathname, features, preview: isVisitorPreview(location.search) })) {
    return <><TenantBranding /><InternalPortalLogin config={tenantConfig} clientSlug={clientSlug} /></>;
  }

  return (
    <div
      className="tenant-portal min-h-dvh w-full flex flex-col"
      style={{
        backgroundColor: "var(--tenant-color-surface)",
        color: "var(--tenant-color-text)",
      }}
    >
      <TenantBranding />
      <Navbar />
      <FloatingGuide />
      <main className="flex-1 mx-4 mt-4">
        {/* Con la contraseña inicial la API responde 403: la pantalla se monta recién tras cambiarla. */}
        {!mustChangePassword && <Outlet />}
      </main>
      <TenantFooter config={tenantConfig} tenantName={tenantName} clientSlug={clientSlug} />
    </div>
  );
}

function InternalPortalLogin({ config, clientSlug }) {
  const { logoUrl } = useTenantBranding();
  return <main className="tenant-portal grid min-h-dvh place-items-center p-5" style={{ backgroundColor: "var(--tenant-color-surface)", color: "var(--tenant-color-text)" }}>
    <section className="w-full max-w-sm rounded-2xl bg-white p-6 text-neutral-900 shadow-xl">
      {logoUrl && <img src={logoUrl} alt="" className="mx-auto mb-3 h-16 w-auto object-contain" />}
      <h1 className="text-center text-xl font-semibold">{config?.name}</h1>
      <p className="mb-4 mt-1 text-center text-sm text-neutral-600">Iniciá sesión para continuar.</p>
      <LoginForm portalSlug={clientSlug} />
    </section>
  </main>;
}

function TenantFooter({ config, tenantName, clientSlug }) {
  const address = [config?.address, config?.city, config?.province].filter(Boolean).join(", ");
  const links = [
    ["Instagram", config?.socialLinks?.instagramUrl],
    ["Facebook", config?.socialLinks?.facebookUrl],
    ["LinkedIn", config?.socialLinks?.linkedInUrl],
    ["Otra red", config?.socialLinks?.otherSocialUrl],
  ].filter(([, url]) => typeof url === "string" && url);
  return <footer className="tenant-footer mt-10 rounded-t-3xl text-white"><div className="grid w-full gap-7 px-5 py-8 text-sm sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr] lg:px-8"><div className="flex flex-col items-start gap-2"><p className="font-semibold">{tenantName}</p>{clientSlug && <Link className="text-white/75 underline-offset-4 hover:text-white hover:underline" to={`/${clientSlug}/terms`}>Términos y servicios</Link>}</div>{links.length > 0 && <div className="lg:text-center"><p className="font-semibold">Seguinos</p><div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 lg:justify-center">{links.map(([label, url]) => <a key={label} className="text-white/75 underline-offset-4 hover:text-white hover:underline" href={url} target="_blank" rel="noreferrer">{label}</a>)}</div></div>}<div className={`flex flex-col lg:items-end lg:text-right ${links.length ? "" : "lg:col-start-3"}`}>{address && <p className="text-white/75">{address}</p>}{config?.phoneNumber && <a className="mt-1 inline-block text-white/75 hover:text-white" href={`tel:${config.phoneNumber}`}>{config.phoneNumber}</a>}</div></div><p className="border-t border-white/15 px-5 py-3 text-center text-xs text-white/55">Plataforma desarrollada por <span className="font-semibold text-white/70">APIGRAFA</span> © {new Date().getFullYear()}</p></footer>;
}

function PublicPortalSkeleton() {
  return <main className="min-h-dvh bg-white p-4 text-neutral-700 sm:p-7" aria-busy="true" aria-label="Cargando portal">
    <div className="mx-auto max-w-6xl animate-pulse space-y-7">
      <div className="flex h-14 items-center justify-between rounded-b-2xl border border-neutral-200 bg-neutral-100 px-5">
        <div className="h-6 w-32 rounded bg-neutral-300" />
        <div className="h-8 w-24 rounded-full bg-neutral-200" />
      </div>
      <section className="space-y-4 py-6"><div className="h-10 max-w-xl rounded-lg bg-neutral-200" /><div className="h-5 max-w-2xl rounded bg-neutral-200" /><div className="h-5 max-w-xl rounded bg-neutral-200" /></section>
      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100"><div className="h-44 bg-neutral-200" /><div className="space-y-3 p-5"><div className="h-5 w-3/4 rounded bg-neutral-300" /><div className="h-4 w-full rounded bg-neutral-200" /><div className="h-4 w-2/3 rounded bg-neutral-200" /></div></div>)}</section>
    </div>
  </main>;
}
