import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { LayoutGrid, LogOut, UserRound } from "lucide-react";

// Una entrada está activa si coincide la ruta y, dentro de /admin, la sección.
function isActive(to, location) {
  const target = new URL(to, "http://x");
  if (target.pathname !== location.pathname) return false;
  const section = (params) => params.get("section") ?? "panel";
  return section(target.searchParams) === section(new URLSearchParams(location.search));
}

// Riel lateral del personal (solo escritorio). Los ítems vienen de Navbar, que ya
// resuelve módulos y permisos; el mismo arreglo alimenta el menú móvil.
export default function StaffRail({ items, userName, platformPanelHref, onLogout }) {
  const location = useLocation();
  const [accountOpen, setAccountOpen] = useState(false);
  const showGroups = new Set(items.map((item) => item.group).filter(Boolean)).size > 1;
  let lastGroup;

  return (
    <nav className="staff-rail" aria-label="Gestión">
      <ul>
        {items.map((item) => {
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
            <li key={item.key}>
              {heading && <p className="staff-rail-group" aria-hidden="true">{heading}</p>}
              {item.to ? (
                <Link
                  to={item.to}
                  title={item.label}
                  data-tour={item.tour}
                  className="staff-rail-item"
                  aria-current={isActive(item.to, location) ? "page" : undefined}
                >
                  {content}
                </Link>
              ) : (
                <button type="button" title={item.label} data-tour={item.tour} className="staff-rail-item" onClick={item.onClick}>
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div
        className="staff-rail-account"
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAccountOpen(false); }}
        onKeyDown={(e) => { if (e.key === "Escape") setAccountOpen(false); }}
      >
        <button
          type="button"
          className="staff-rail-item"
          title="Cuenta"
          aria-expanded={accountOpen}
          aria-controls="staff-rail-account-menu"
          onClick={() => setAccountOpen((value) => !value)}
        >
          <UserRound aria-hidden="true" />
          <span>{userName || "Cuenta"}</span>
        </button>
        {accountOpen && (
          <div id="staff-rail-account-menu" className="staff-rail-menu">
            {platformPanelHref && (
              <Link to={platformPanelHref} onClick={() => setAccountOpen(false)}><LayoutGrid aria-hidden="true" />Panel APIGRAFA</Link>
            )}
            <button type="button" onClick={onLogout}><LogOut aria-hidden="true" />Cerrar sesión</button>
          </div>
        )}
      </div>
    </nav>
  );
}
