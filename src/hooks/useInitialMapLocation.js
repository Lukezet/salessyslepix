import { useMemo } from "react";
import { resolveInitialMapLocation } from "../services/mapLocation";
import { useTenantConfig } from "../store/tenantConfig";

export function useInitialMapLocation(companySlug) {
  const config = useTenantConfig((state) => state.config);
  const province = config?.province;
  const matchesCompany = Boolean(config) && (!companySlug || config.slug === companySlug);
  return useMemo(() => matchesCompany ? resolveInitialMapLocation(province) : null, [matchesCompany, province]);
}
