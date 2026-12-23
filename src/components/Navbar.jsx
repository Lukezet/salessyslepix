import { moduleDictionary } from "../services/moduleDictionary";
import GuideButton from "./guides/GuideButton";
// Navbar.jsx
import { useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  useNavigate,
  useLocation,
  useParams,
} from "react-router-dom";
import { LogOut, LayoutDashboard, Receipt, Package, Boxes, CalendarCheck, Users, Search, ShoppingCart, Menu, X } from "lucide-react";
import TenantSidebar from "./TenantSidebar";
import { useCart } from "../store/cart";
import { useAuth } from "../store/auth";
import { useUsdRate } from "../store/usdRate";
import { useGastronomyEnabled, useTenantBranding, useTenantConfig, useCartEnabled } from "../store/tenantConfig";
import userIcon from "../assets/user.png";
import userOut from "../assets/logout.png";
import Login from "./auth/Login";
import ForcePasswordChangeModal from "./auth/ForcePasswordChangeModal";
import DolarRefreshModal from "./DolarRefreshModal";
import AgentScheduleDialog from "./realestate/AgentScheduleDialog";
import { isVisitorPreview as getVisitorPreviewMode } from "../utils/visitorPreview";
import { MODULES, independentBlockEnabled, moduleAssigned } from "../services/componentModules";
import { hasPermission, COMPANY_ROLES } from "../services/permissions";
import { useCollectionsOnly, useCollectionsStaffItems } from "../pages/Collections/useCollections";
import { useGastronomyStaffItems } from "../pages/Gastronomy/useGastronomyStaffItems";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [usdOpen, setUsdOpen] = useState(false);
  const [agentScheduleOpen, setAgentScheduleOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [term, setTerm] = useState("");
  const searchToggle = useRef(null);
  const mobileSearch = useRef(null);
  useEffect(() => {
    if (searchOpen) mobileSearch.current?.querySelector("input")?.focus();
  }, [searchOpen]);
  const location = useLocation();
  const { clientSlug } = useParams();
  const isAuth = useAuth((s) => s.isAuthenticated);
  const roles = useAuth((s) => s.roles);
  const hasPlatformAdminRole = isAuth && roles?.includes("PlatformAdmin");
  // /admin es siempre la consola de plataforma. Determinarlo por la ruta
  // evita el destello amarillo mientras se restaura la sesión guardada.
  const isPlatformAdmin = location.pathname.startsWith("/admin");
  const isCheckout = location.pathname.endsWith("/checkout");
  const isVisitorPreview = getVisitorPreviewMode(location.search);
  useEffect(() => {
    if (clientSlug && !isAuth && !isVisitorPreview && new URLSearchParams(location.search).get("login") === "1") {
      setLoginOpen(true);
    }
  }, [clientSlug, isAuth, isVisitorPreview, location.search]);
  const isPublicClientPortal = Boolean(clientSlug);
  const cartHref = `${clientSlug ? `/${clientSlug}/cart` : "/cart"}${isVisitorPreview ? "?preview=1" : ""}`;
  // Panel es la consola global de APIGRAFA, no el catálogo del portal actual.
  const panelHref = "/admin?section=clients";
  const productsHref = clientSlug
    ? `/${clientSlug}/admin?section=products`
    : "/admin?section=products";
  const ordersHref = clientSlug
    ? `/${clientSlug}/ordersDashboard`
    : "/ordersDashboard";
  const coordinatorHref = clientSlug
    ? `/${clientSlug}/admin?section=coordination`
    : "/admin?section=coordination";
  const { rate: usdRate, load, refresh } = useUsdRate(); // 👈 usa el store
  const [openRefresh, setOpenRefresh] = useState(false);
  useEffect(() => {
    if (isCheckout) return;
    load(); // GET /api/exchange-rate
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search]);
  useEffect(() => {
    const onFocus = () => load();
    const onPageShow = (e) => {
      if (e.persisted) load();
    }; // back/forward cache
    const onVisibility = () => {
      if (document.visibilityState === "visible") load();
    };

    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    let alive = true;
    (async () => {
      await load(); // 👈 carga inicial global
    })();

    // refresco opcional cada 1h (si querés)
    const id = setInterval(
      () => {
        if (alive) load();
      },
      60 * 60 * 1000,
    );
    return () => {
      alive = false;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const handleOpenModal = () => setOpenRefresh(true);
  const handleCloseModal = () => setOpenRefresh(false);

  const handleConfirmRefresh = async (optionalRate) => {
    const res = await refresh(optionalRate ?? undefined);
    console.log("que carajo traigo", res); // 👈 refresco global
    return res; // el modal no necesita nada más, pero lo devolvemos igual
  };

  const navigate = useNavigate();
  const total = useCart((s) => s.totalItems());

  // PlatformAdmin also has access to the legacy administrative modules.
  const canManage =
    isAuth &&
    !isPlatformAdmin &&
    roles?.some((r) => [...COMPANY_ROLES, "PlatformAdmin"].includes(r));
  const session = useAuth(s => s);
  const canOrders = hasPermission(session, "orders.read");
  const canProducts = hasPermission(session, "catalog.manage");
  const canInventory = hasPermission(session, "inventory.read");
  const companyPanelHref = clientSlug ? `/${clientSlug}/admin?section=panel` : "/admin?section=panel";
  const configuredTenant = useTenantConfig((s) => s.config);
  const tenantIsLoaded = useTenantConfig((s) => s.isLoaded);
  const storeInternal = useTenantConfig((s) => s.features.storeInternal);
  const featureStoreEnabled = useTenantConfig((s) => s.features.store);
  const realEstateEnabled = useTenantConfig((s) => s.features.realEstate);
  const appointmentsEnabled = useTenantConfig((s) => moduleAssigned(s.features, "realEstateAppointments", "realEstate"));
  const cartEnabled = useCartEnabled();
  const storeEnabled =
    !isPublicClientPortal ||
    (tenantIsLoaded &&
      configuredTenant?.slug?.toLowerCase() === clientSlug?.toLowerCase() &&
      featureStoreEnabled && (!storeInternal || isAuth));
  const showStoreNavigation = !isPlatformAdmin && storeEnabled && (!storeInternal || hasPermission(session, "orders.create")) && cartEnabled;
  const tenantFeatures = useTenantConfig((s) => s.features);
  const words = moduleDictionary({ ...tenantFeatures, store: storeEnabled });
  // Gastronomía no usa cotización. Sin slug, la config cargada ya es la autenticada.
  const gastronomyEnabled = useGastronomyEnabled(Boolean(canManage));
  const noGastronomy = configuredTenant?.slug ? gastronomyEnabled === false : !tenantFeatures.gastronomy;
  const showDollarQuote = tenantIsLoaded && noGastronomy &&
    (!isPublicClientPortal || configuredTenant?.slug?.toLowerCase() === clientSlug?.toLowerCase()) &&
    MODULES.some(({ key }) => independentBlockEnabled(tenantFeatures, "dollarQuote", key));
  const showCoordinatorNavigation =
    !isPlatformAdmin &&
    realEstateEnabled &&
    appointmentsEnabled &&
    isAuth &&
    roles?.some((role) =>
      ["RealEstateCoordinator", "Admin", "PlatformAdmin"].includes(role),
    );
  const showAgentSchedule =
    !isPlatformAdmin &&
    realEstateEnabled &&
    appointmentsEnabled &&
    isAuth &&
    roles?.includes("RealEstateAgent") &&
    !roles?.some((role) => ["RealEstateCoordinator", "Admin", "PlatformAdmin"].includes(role));
  const userName = useAuth((s) => s.userName);
  const logout = useAuth((s) => s.logout);
  const gastronomyItems = useGastronomyStaffItems(clientSlug, Boolean(canManage));
  const collectionsItems = useCollectionsStaffItems(clientSlug, Boolean(canManage));
  // Si la empresa sólo tiene Cobranzas, «Gestión» y «Usuarios» sobran; mientras no se sabe, no se muestran.
  const onlyCollections = useCollectionsOnly(clientSlug, Boolean(canManage));
  const hideAdminItems = onlyCollections !== false;
  const homeHref = isPlatformAdmin
    ? "/admin?section=clients"
    : isPublicClientPortal
      ? `/${clientSlug}/${onlyCollections ? "cobranzas" : "home"}`
      : "/";
  const goHome = (event) => {
    event.preventDefault();
    navigate(homeHref);
    setOpen(false);
  };
  // Accesos de gestión: una sola lista para el menú lateral (escritorio) y el menú móvil.
  // Para sumar un grupo nuevo (p. ej. «Local») basta agregar entradas aquí.
  const staffItems = [
    canManage && !hideAdminItems && { key: "panel", label: "Gestión", icon: LayoutDashboard, to: companyPanelHref },
    canManage && storeEnabled && canOrders && { key: "orders", group: "Tienda", label: "Ventas", icon: Receipt, to: ordersHref, tour: "portal-orders" },
    canManage && storeEnabled && canProducts && { key: "products", group: "Tienda", label: "Productos", icon: Package, to: productsHref, tour: "portal-products" },
    canManage && storeEnabled && canInventory && { key: "inventory", group: "Tienda", label: "Stock", icon: Boxes, to: clientSlug ? `/${clientSlug}/admin?section=inventory` : "/admin?section=inventory" },
    ...gastronomyItems,
    ...collectionsItems,
    showCoordinatorNavigation && { key: "coordination", group: "Inmuebles", label: "Coordinar", icon: CalendarCheck, to: coordinatorHref, tour: "portal-coordinator" },
    showAgentSchedule && { key: "agent-schedule", group: "Inmuebles", label: "Coordinar", icon: CalendarCheck, tour: "portal-agent-schedule", onClick: () => { setOpen(false); setAgentScheduleOpen(true); } },
    canManage && !hideAdminItems && hasPermission(session, "users.manage") && { key: "users", label: "Usuarios", icon: Users, to: clientSlug ? `/${clientSlug}/admin?section=users` : "/admin?section=users" },
  ].filter(Boolean);
  const { logoUrl } = useTenantBranding();
  const tenantName = useTenantConfig(
    (s) => s.config?.name ?? (clientSlug || "LePix"),
  );
  const initials = tenantName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  const onSearchSubmit = (e) => {
    e.preventDefault();
    if (isVisitorPreview) return;
    const q = term.trim();
    if (!q) return;
    navigate(
      `${clientSlug ? `/${clientSlug}` : ""}/search?q=${encodeURIComponent(q)}`,
    );
    setOpen(false);
    setSearchOpen(false);
  };
  const openLogin = () => {
    if (isVisitorPreview) return;
    setLoginOpen(true);
    setOpen(false);
  };

  // Logo completo del cliente; sin logo, sus iniciales y el nombre. Misma pieza en la barra móvil y el menú lateral.
  const brand = (
    <Link
      to={homeHref}
      onClick={goHome}
      aria-label={`Ir al inicio de ${tenantName}`}
      className="tenant-brand"
    >
      {logoUrl ? (
        <img src={logoUrl} alt="" />
      ) : (
        <>
          <span className="tenant-brand-initials" aria-hidden="true">{initials}</span>
          <span className="tenant-brand-name">{tenantName}</span>
        </>
      )}
    </Link>
  );

  const searchForm = (
    <form
      onSubmit={onSearchSubmit}
      data-tour="portal-search" role="search"
      className="relative w-full"
    >
      <input
        type="text"
        value={term}
        onChange={(e) => {
          if (!isVisitorPreview) setTerm(e.target.value);
        }}
        disabled={isVisitorPreview}
        readOnly={isVisitorPreview}
        tabIndex={isVisitorPreview ? -1 : undefined}
        placeholder={words.searchPlaceholder} aria-label={words.searchTitle}
        autoComplete="off"
        className={`w-full rounded-full inputRan text-ellipsis ${term ? "pr-18!" : "pr-11!"} text-sm focus:outline-none focus:ring text-neutral-900 placeholder:text-neutral-500`}
      />
      {term && (
        <button
          type="button"
          aria-label="Limpiar búsqueda"
          disabled={isVisitorPreview}
          onClick={() => setTerm("")}
          className="absolute right-10 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-neutral-900 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
      <button
        type="submit"
        aria-label="Buscar"
        disabled={isVisitorPreview}
        className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-neutral-900 hover:bg-gray-100"
      >
        <Search className="h-5 w-5" aria-hidden="true" />
      </button>
    </form>
  );

  const usdQuote = canManage && showDollarQuote && (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setUsdOpen((value) => !value)}
        className="tenant-usd-trigger"
        aria-expanded={usdOpen}
        aria-controls="usd-rate-popover"
        title="Cotización del dólar blue"
      >
        <span>USD</span><b className="tabular-nums">{usdRate != null ? usdRate.toLocaleString("es-AR", { maximumFractionDigits: 0 }) : "—"}</b>
      </button>
      {usdOpen && (
        <div id="usd-rate-popover" className="tenant-usd-popover">
          <div className="tenant-usd-heading">
            <span className="tenant-usd-popover-icon" aria-hidden="true">$</span>
            <div><p>Tipo de cambio</p><strong>Dólar blue</strong></div>
            <span className="tenant-usd-status"><i />Actual</span>
          </div>
          <div className="tenant-usd-rate">
            <span>Cotización</span>
            <strong className="tabular-nums">{usdRate != null ? usdRate.toLocaleString("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : "—"}</strong>
            <small>ARS</small>
          </div>
          {roles?.some(role => ["Admin", "PlatformAdmin"].includes(role)) && <button
            type="button"
            onClick={handleOpenModal}
            className="tenant-usd-update"
          >
            <span aria-hidden="true">↻</span> Actualizar cotización
          </button>}
        </div>
      )}
    </div>
  );

  const adminBar = (
    <header data-app-navbar className="admin-navbar sticky top-0 z-[1000] rounded-b-xl">
      <div className="relative flex h-14 w-full min-w-0 items-center justify-between gap-2 px-4 sm:px-12">
        <Link
          to="/admin?section=clients"
          className="inline-flex items-center gap-2 font-bold tracking-tight text-slate-50"
          aria-label="Ir al inicio de APIGRAFA"
        >
          <span className="grid size-8 place-items-center rounded-lg border border-sky-300/30 bg-sky-300/10 text-sky-200" aria-hidden="true">
            <svg viewBox="0 0 24 24" className="size-4 fill-current"><path d="M3 3h7v7H3V3Zm11 0h7v7h-7V3ZM3 14h7v7H3v-7Zm11 0h7v7h-7v-7Z" /></svg>
          </span>
          <span>APIGRAFA</span>
        </Link>
        <button
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          className="xl:hidden inline-flex shrink-0 items-center justify-center w-10 h-10 rounded-md active:scale-95 transition"
          onClick={() => setOpen((o) => !o)}
        >
          <Menu aria-hidden="true" />
        </button>
        <nav className="admin-nav ml-auto hidden shrink-0 items-center font-semibold xl:flex">
          <NavLink to="/admin?section=clients" className="transition active:scale-95">Clientes</NavLink>
          <NavLink to="/admin?section=modules" className="transition active:scale-95">Módulos</NavLink>
          {!isAuth ? (
            <button
              onClick={openLogin}
              aria-label="Iniciar sesión"
              disabled={isVisitorPreview}
              aria-disabled={isVisitorPreview}
              className={`inline-flex h-9 w-9 shrink-0 self-center items-center justify-center rounded-full transition admin-navbar-action ${isVisitorPreview ? "cursor-not-allowed opacity-60" : "hover:opacity-90 active:scale-95 cursor-pointer"}`}
            >
              <img src={userIcon} alt="" className="h-5 w-5 transition hover:scale-110 active:scale-90" />
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-sm">Hola, {userName}</span>
              <button
                onClick={logout}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="inline-flex h-9 w-9 shrink-0 self-center items-center justify-center rounded-full transition active:scale-95 cursor-pointer admin-navbar-action"
              >
                <img src={userOut} alt="" className="w-5 h-5 hover:scale-110 transition active:scale-90 brightness-0 invert" />
              </button>
            </div>
          )}
        </nav>
      </div>
      <div
        id="mobile-menu"
        className={
          "xl:hidden bg-white transition-all duration-300 " +
          (open ? "max-h-[calc(100dvh-3.5rem)] overflow-y-auto opacity-100" : "max-h-0 overflow-hidden opacity-0")
        }
      >
        <div className="admin-navbar pl-2 pb-3 flex flex-col">
          <NavLink to="/admin?section=clients" className="mobile-nav-item" onClick={() => setOpen(false)}>Clientes</NavLink>
          <NavLink to="/admin?section=modules" className="mobile-nav-item" onClick={() => setOpen(false)}>Módulos</NavLink>
          {!isAuth ? (
            <button
              onClick={openLogin}
              disabled={isVisitorPreview}
              aria-disabled={isVisitorPreview}
              className={`mobile-nav-item text-left ${isVisitorPreview ? "cursor-not-allowed opacity-60" : ""}`}
            >
              Iniciar sesión
            </button>
          ) : (
            <button onClick={() => { logout(); setOpen(false); }} className="mobile-nav-item text-left flex items-center">
              Salir ({userName}) <LogOut className="ml-2 h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </header>
  );

  const cartBadge = (
    <span className="absolute -right-2 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-green-900 px-1 text-[11px] font-semibold leading-none text-white">
      {total}
    </span>
  );

  return (
    <>
      {isPlatformAdmin ? adminBar : (
        <>
          {/* Teléfono y tablet (< lg): barra fina. En escritorio todo vive en el menú lateral. */}
          <header data-app-navbar className="tenant-header sticky top-0 z-[1000] rounded-b-xl lg:hidden">
            <div className="flex h-14 min-w-0 items-center gap-1 px-3">
              <div className="mr-auto min-w-0">{brand}</div>
              <button
                ref={searchToggle}
                type="button"
                aria-label="Buscar"
                aria-expanded={searchOpen}
                aria-controls="mobile-search"
                className="tenant-bar-button"
                onClick={() => setSearchOpen((o) => !o)}
              >
                <Search aria-hidden="true" />
              </button>
              {showStoreNavigation && (
                <NavLink data-tour="portal-cart" to={cartHref} aria-label={`Carrito (${total})`} className="tenant-bar-button relative">
                  <span className="relative flex">
                    <ShoppingCart aria-hidden="true" />
                    {cartBadge}
                  </span>
                </NavLink>
              )}
              <button
                aria-label={open ? "Cerrar menú" : "Abrir menú"}
                aria-expanded={open}
                data-tour="portal-menu"
                aria-controls="mobile-menu"
                className="tenant-bar-button"
                onClick={() => setOpen((o) => !o)}
              >
                {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
              </button>
            </div>
            {searchOpen && (
              <div
                id="mobile-search"
                ref={mobileSearch}
                className="px-3 pb-3"
                onKeyDown={(e) => {
                  if (e.key !== "Escape") return;
                  setSearchOpen(false);
                  searchToggle.current?.focus();
                }}
              >
                {searchForm}
              </div>
            )}

            <div
              id="mobile-menu"
              className={
                "bg-white transition-all duration-300 " +
                (open
                  ? "max-h-[calc(100dvh-3.5rem)] overflow-y-auto opacity-100"
                  : "max-h-0 overflow-hidden opacity-0")
              }
            >
              <div className="tenant-header pl-2 pb-3 flex flex-col">
                {hasPlatformAdminRole && (
                  <NavLink to={panelHref} className="mobile-nav-item" onClick={() => setOpen(false)}>
                    Panel
                  </NavLink>
                )}
                {/* Sólo Cobranzas ya trae su propio «Inicio» y el del portal redirige allí. */}
                {onlyCollections !== true && (
                  <NavLink to={homeHref} className="mobile-nav-item" onClick={goHome}>
                    Inicio
                  </NavLink>
                )}
                {showStoreNavigation && (
                  <NavLink to={cartHref} className="mobile-nav-item" onClick={() => setOpen(false)}>
                    Carrito ({total})
                  </NavLink>
                )}
                {staffItems.map(({ key, label, to, onClick, tour }) =>
                  to ? (
                    <NavLink key={key} data-tour={tour} to={to} className="mobile-nav-item" onClick={() => setOpen(false)}>
                      {label}
                    </NavLink>
                  ) : (
                    <button key={key} type="button" data-tour={tour} className="mobile-nav-item text-left" onClick={onClick}>
                      {label}
                    </button>
                  ),
                )}

                {!isAuth ? (
                  <button
                    onClick={openLogin}
                    disabled={isVisitorPreview}
                    aria-disabled={isVisitorPreview}
                    className={`mobile-nav-item text-left ${isVisitorPreview ? "cursor-not-allowed opacity-60" : ""}`}
                  >
                    Iniciar sesión
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      logout();
                      setOpen(false);
                    }}
                    className="mobile-nav-item text-left flex items-center"
                  >
                    Salir ({userName}){" "}
                    <LogOut className="ml-2 h-5 w-5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </header>

          <TenantSidebar
            brand={brand}
            tools={
              <div className="tenant-sidebar-tools">
                {searchForm}
                {usdQuote}
                {showStoreNavigation && (
                  <NavLink data-tour="portal-cart" to={cartHref} className="tenant-sidebar-item">
                    <ShoppingCart aria-hidden="true" />
                    <span>Carrito</span>
                    <b className="tenant-sidebar-count tabular-nums">{total}</b>
                  </NavLink>
                )}
              </div>
            }
            items={staffItems}
            isAuth={isAuth}
            userName={userName}
            platformPanelHref={hasPlatformAdminRole ? panelHref : undefined}
            onLogin={openLogin}
            onLogout={logout}
            loginDisabled={isVisitorPreview}
          />
          {isAuth && !isVisitorPreview && <GuideButton tour="portal" />}
        </>
      )}

      <DolarRefreshModal
        open={openRefresh}
        onClose={handleCloseModal}
        onConfirm={handleConfirmRefresh}
        allowManual={Boolean(hasPlatformAdminRole)}
      />
      {agentScheduleOpen && <AgentScheduleDialog onClose={() => setAgentScheduleOpen(false)} />}

      {/* Modal Login */}
      <Login open={loginOpen} onClose={() => setLoginOpen(false)} />
      <ForcePasswordChangeModal />
    </>
  );
}
