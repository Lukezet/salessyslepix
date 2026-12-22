import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../store/auth";
import { useCollectionsTabs } from "./useCollections";

export function CollectionsCard() {
  const { clientSlug } = useParams();
  const session = useAuth((state) => state);
  const tabs = useCollectionsTabs(clientSlug, session.isAuthenticated);
  return tabs.length ? <Link to={tabs[0].to} className="admin-glass rounded-2xl p-6 transition hover:-translate-y-0.5 hover:border-sky-300/50">
    <h2 className="text-lg font-bold text-white">Cobranzas</h2>
    <p className="mt-2 text-sm text-slate-300">Préstamos, cuotas y cobros de tus clientes.</p>
    <span className="mt-5 inline-block text-sm font-semibold text-sky-200">Abrir Cobranzas →</span>
  </Link> : null;
}
