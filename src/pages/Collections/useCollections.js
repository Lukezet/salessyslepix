import { Bell, CalendarCheck, FilePlus, HandCoins, House, Users } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../store/auth";
import { useCollectionsEnabled, useGastronomyEnabled, useTenantConfig } from "../../store/tenantConfig";
import { hasPermission } from "../../services/permissions";
import { isVisitorPreview } from "../../utils/visitorPreview";
import { COLLECTIONS_TABS, collectionsLanding, collectionsOnly, isOnlyCollector } from "../../services/collectionsRules";

const TAB_ICONS = { "": House, cobrar: CalendarCheck, clientes: Users, prestamos: HandCoins, "prestamos/nuevo": FilePlus, avisos: Bell };

// Pestañas visibles: módulo activo en la empresa ya cargada y permiso de cada pantalla.
export function useCollectionsTabs(slug, active) {
  const enabled = useCollectionsEnabled(active);
  const session = useAuth((state) => state);
  if (!active || !enabled || !slug) return [];
  return COLLECTIONS_TABS.filter((tab) => hasPermission(session, tab.permission))
    .map((tab) => ({ ...tab, to: tab.key ? `/${slug}/cobranzas/${tab.key}` : `/${slug}/cobranzas` }));
}

export function useCollectionsStaffItems(slug, active) {
  return useCollectionsTabs(slug, active).map((tab) => ({
    key: `collections-${tab.key || "inicio"}`, group: "Cobranzas", label: tab.label, icon: TAB_ICONS[tab.key], to: tab.to,
  }));
}

export function useCollectionsOnly(slug, active) {
  const features = useTenantConfig((state) => state.features);
  const gastronomy = useGastronomyEnabled(active);
  const tabs = useCollectionsTabs(slug, active);
  return active && slug ? collectionsOnly({ features, gastronomy, tabs }) : false;
}

// Quien sólo cobra, o cuya empresa sólo tiene Cobranzas, no usa el panel: va a su primera pestaña.
export function useAdminPanelLanding(slug) {
  const session = useAuth((state) => state);
  const tabs = useCollectionsTabs(slug, session.isAuthenticated);
  const onlyCollections = useCollectionsOnly(slug, session.isAuthenticated);
  return tabs.length && (onlyCollections || isOnlyCollector(session.roles)) ? tabs[0].to : null;
}

// Inicio del portal: en una empresa sin nada público, el personal entra directo a Cobranzas.
export function useCollectionsHomeLanding(clientSlug) {
  const { search } = useLocation();
  const session = useAuth((state) => state);
  const features = useTenantConfig((state) => state.features);
  const preview = isVisitorPreview(search);
  const tabs = useCollectionsTabs(clientSlug, session.isAuthenticated && !preview);
  return collectionsLanding({ session, clientSlug, preview, features, tabs });
}
