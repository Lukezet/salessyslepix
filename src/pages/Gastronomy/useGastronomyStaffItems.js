import { Armchair, ChartColumn, ChefHat, Store, Wallet } from "lucide-react";
import { useAuth } from "../../store/auth";
import { useGastronomyEnabled } from "../../store/tenantConfig";
import { hasPermission } from "../../services/permissions";
import { GASTRONOMY_TABS } from "../../services/gastronomyRules";

const TAB_ICONS = { "": Store, mesas: Armchair, cocina: ChefHat, caja: Wallet, reportes: ChartColumn };

// Grupo «Local» del riel del personal y del menú móvil (misma forma que staffItems de Navbar).
export function useGastronomyStaffItems(slug, active) {
  const enabled = useGastronomyEnabled(active);
  const session = useAuth((state) => state);
  if (!active || !enabled || !slug) return [];
  return GASTRONOMY_TABS.filter((tab) => hasPermission(session, tab.permission)).map((tab) => ({
    key: `gastronomy-${tab.key || "mostrador"}`, group: "Local", label: tab.label, icon: TAB_ICONS[tab.key],
    to: tab.key ? `/${slug}/gastronomia/${tab.key}` : `/${slug}/gastronomia`,
  }));
}
