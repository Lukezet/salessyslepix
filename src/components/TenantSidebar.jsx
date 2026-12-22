import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { LayoutGrid, LogIn, LogOut, UserRound } from "lucide-react";

// Una entrada está activa si coincide la ruta y, dentro de /admin, la sección.
function isActive(to, location) {
  const target = new URL(to, "http://x");
  if (target.pathname !== location.pathname) return false;
  const section = (params) => params.get("section") ?? "panel";
  return section(target.searchParams) === section(new URLSearchParams(location.search));
}

// Menú lateral de escritorio (≥ lg) de los portales de cliente. Navbar resuelve módulos,
// permisos y piezas (logo, buscador, cotización, carrito); aquí solo se ordenan.
// Los `items` son los mismos que alimentan el menú móvil.
export default function TenantSidebar({ brand, tools, items, isAuth, userName, platformPanelHref, onLogin, onLogout, loginDisabled }) {
  const location = useLocation();
  const [accountOpen, setAccountOpen] = useState(false);
  const showGroups = new Set(items.map((item) => item.group).filter(Boolean)).size > 1;
  let lastGroup;

  return (
    <aside className="tenant-sidebar" aria-label="Menú principal">
      <div className="tenant-sidebar-brand">{brand}</div>
      <div className="tenant-sidebar-scroll">
        {tools}
        {items.length > 0 && (
          <nav aria-label="Gestión">
            <ul>
              {items.map((item, index) => {
                const Icon = item.icon;
                const heading = showGroups && item.group && item.group !== lastGroup ? item.group : null;
                lastGroup = item.group ?? lastGroup;
                const content = (
                  <>
                    <Icon aria-hidden="true" />
                    <span>{item.label}</span>
                  </>
                );
                return (
                  <li key={item.key} className={showGroups && !item.group && items[index - 1]?.group ? "tenant-sidebar-separated" : undefined}>
                    {heading && <p className="tenant-sidebar-group" aria-hidden="true">{heading}</p>}
                    {item.to ? (
                      <Link
                        to={item.to}
                        data-tour={item.tour}
                        className="tenant-sidebar-item"
                        aria-current={isActive(item.to, location) ? "page" : undefined}
                      >
                        {content}
                      </Link>
                    ) : (
                      <button type="button" data-tour={item.tour} className="tenant-sidebar-item" onClick={item.onClick}>
                        {content}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>
      <div
        className="tenant-sidebar-account"
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAccountOpen(false); }}
        onKeyDown={(e) => { if (e.key === "Escape") setAccountOpen(false); }}
      >
        {isAuth ? (
          <>
            <button
              type="button"
              className="tenant-sidebar-item"
              aria-expanded={accountOpen}
              aria-controls="tenant-sidebar-account-menu"
              onClick={() => setAccountOpen((value) => !value)}
            >
              <UserRound aria-hidden="true" />
              <span>{userName || "Cuenta"}</span>
            </button>
            {accountOpen && (
              <div id="tenant-sidebar-account-menu" className="tenant-sidebar-menu">
                {platformPanelHref && (
                  <Link to={platformPanelHref} onClick={() => setAccountOpen(false)}><LayoutGrid aria-hidden="true" />Panel APIGRAFA</Link>
                )}
                <button type="button" onClick={onLogout}><LogOut aria-hidden="true" />Cerrar sesión</button>
              </div>
            )}
          </>
        ) : (
          <button type="button" className="tenant-sidebar-item" onClick={onLogin} disabled={loginDisabled} aria-disabled={loginDisabled}>
            <LogIn aria-hidden="true" />
            <span>Iniciar sesión</span>
          </button>
        )}
      </div>
    </aside>
  );
}
