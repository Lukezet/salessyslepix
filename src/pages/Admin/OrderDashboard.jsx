import MoneyInput from "../../components/MoneyInput";
import { createPortal } from "react-dom";
import SidePanel from "../../components/SidePanel";
import React, { useEffect, useMemo, useState } from "react";
import { getOrders, getOrdersSummary, deleteOrder, updateOrderState, updateOrder, searchProducts2} from "../../services/catalog";
import { formatDateTime } from "../../utils/formatDateTime";
import StateDropdown from "../../components/StateDropdown";
import { useAuth } from "../../store/auth";
import { hasPermission } from "../../services/permissions";
import OrderWhatsAppActions from "../../components/OrderWhatsAppActions";
import { orderStateLabel } from "../../utils/orderState";
import { displayMedia } from "../../services/displayMedia";
import { useTenantConfig } from "../../store/tenantConfig";
import { independentBlockEnabled } from "../../services/componentModules";
// ======================
// Utils
// ======================
const formatCurrency = (n) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n || 0);

function ComboDescription({ label, description }) {
  const products = description.split(/\s+\+\s+(?=\d+(?:[.,]\d+)?\s*×\s*)/);
  return <div className="mt-2 text-xs text-slate-600"><strong>{label}</strong><ul className="mt-1 list-disc pl-4">{products.map((product, index) => <li key={index}>{product}</li>)}</ul></div>;
}

function ComboContents({ detail }) {
  let saved = null;
  try { saved = detail.comboProductsSnapshotJson ? JSON.parse(detail.comboProductsSnapshotJson) : null; } catch { /* Old or invalid snapshots cannot be reconstructed. */ }
  if (Array.isArray(saved) && saved.length) return <div className="mt-2 text-xs text-slate-600"><p className="font-semibold">Contenido por combo:</p><ul className="list-disc pl-4">{saved.map((item, i) => <li key={i}>{item.Quantity ?? item.quantity} × {item.Name ?? item.name}</li>)}</ul></div>;
  if (saved?.description) return <ComboDescription label="Contenido por combo:" description={saved.description} />;
  if (detail.currentComboDescription) return <ComboDescription label="Composición actual del combo (no guardada en este pedido):" description={detail.currentComboDescription} />;
  return null;
}


const stateColors = {
  Pending: "bg-yellow-100 text-yellow-800 ring-yellow-200",
  Approved: "bg-blue-100 text-blue-800 ring-blue-200",
  Delivered: "bg-green-100 text-green-800 ring-green-200",
  Cancelled: "bg-rose-100 text-rose-800 ring-rose-200",
};
const stateBg = {
  Pending: "border-2 border-yellow-400  hover:bg-yellow-100 ",
  Approved: "border-2 border-blue-400 hover:bg-blue-100 ",
  Delivered: "border-2 border-green-400  hover:bg-green-100 ",
  Cancelled: "border-2 border-rose-400 hover:bg-rose-100 ",
};


// ======================
// Componente principal (100% JS, sin dependencias extras)
// ======================
export default function OrdersDashboard({ initialPageSize = 10, initialSearch = "", initialStateFilter = "" }) {
  const session = useAuth(s => s);
  const tenantFeatures = useTenantConfig(s => s.features);
  const tenantLoaded = useTenantConfig(s => s.isLoaded);
  const usdEnabled = tenantLoaded && independentBlockEnabled(tenantFeatures, "dollarQuote", "store");
  const canRead = hasPermission(session, "orders.read");
  const canEdit = hasPermission(session, "orders.edit");
  const canCancel = hasPermission(session, "orders.cancel");
  const canProgress = hasPermission(session, "orders.progress");
  const canReport = hasPermission(session, "reports.read");
    // Buscador de productos/variantes
  const [prodQuery, setProdQuery] = useState("");
  const [prodResults, setProdResults] = useState([]);
  const [prodOpen, setProdOpen] = useState(false);
  const [prodLoading, setProdLoading] = useState(false);
  const [prodError, setProdError] = useState("");


  // Filtros y paginación
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [stateFilter, setStateFilter] = useState(initialStateFilter);

  // Data
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null); // { items, page, pageSize, totalCount, totalPages }

  // Modales
  const [selected, setSelected] = useState(null); // para ver detalle
  const [confirmDelete, setConfirmDelete] = useState(null);
  // Edición
  const [editMode, setEditMode] = useState(false);
  const [editModel, setEditModel] = useState(null);
  const [saving, setSaving] = useState(false);
  // Resumen simple (últimos 30 días por defecto)
  const [summary, setSummary] = useState([]);
  const [summaryFrom, setSummaryFrom] = useState(() => new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  const [summaryTo, setSummaryTo] = useState(() => new Date().toISOString().slice(0, 10));

  // Carga de listado (paginado + filtros)
  useEffect(() => {
    if (!canRead) return;
    let cancel = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const payload = await getOrders(page, pageSize, searchTerm, stateFilter);
        if (!cancel) setData(payload);
      } catch (e) {
        if (!cancel) setError(e?.message || "Error al cargar");
      } finally {
        if (!cancel) setLoading(false);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [page, pageSize, searchTerm, stateFilter, canRead]);

  // Carga de resumen
  const loadSummary = async () => {
    if (!canReport) return;
    try {
      const fromISO = new Date(summaryFrom).toISOString();
      const toISO = new Date(new Date(summaryTo).setHours(23, 59, 59, 999)).toISOString();
      const s = await getOrdersSummary(fromISO, toISO);
      setSummary(Array.isArray(s) ? s : []);
    } catch {
      setSummary([]);
    }
  };

  useEffect(() => {
    loadSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Construye el payload UpdateOrderDto según tu backend
const buildUpdateDto = (m) => ({
  customerName: m.customerName ?? "",
  // customerEmail: m.customerEmail ?? "",
  customerPhone: m.customerPhone ?? "",
  customerAddress: m.customerAddress ?? "",
  customerObservations: m.customerObservations ?? "",
  paymentMethod: m.paymentMethod ?? "Efectivo",
  paymentAmount: m.paymentAmount !== "" && m.paymentAmount != null ? Number(m.paymentAmount) : null,
  discountAmount: m.discountAmount !== "" && m.discountAmount != null ? Number(m.discountAmount) : null,
  discountPercent: m.discountPercent !== "" && m.discountPercent != null ? Number(m.discountPercent) : null,
  refreshExchangeRate: usdEnabled && !!m.refreshExchangeRate,
  exchangeRateOverride: usdEnabled && m.exchangeRateOverride !== "" && m.exchangeRateOverride != null ? Number(m.exchangeRateOverride) : null,
  details: (m.details || []).map(d => ({
    id: d.id || 0,
    productVariantId: Number(d.productVariantId),
    quantity: Number(d.quantity),
    note: d.note ?? null,
    // si está vacío/no numérico => null para que el backend recalcule
    unitPriceOverride: d.unitPriceOverride !== "" && d.unitPriceOverride != null
      ? Number(d.unitPriceOverride)
      : null
  }))
});

// Prepara un modelo editable desde `selected`
const makeEditable = (o) => ({
  id: o.id,
  customerName: o.customerName || "",
  // customerEmail: o.customerEmail || "",
  customerPhone: o.customerPhone || "",
  customerAddress: o.customerAddress || "",
  customerObservations: o.customerObservations || "",
  paymentMethod: o.paymentMethod || "Efectivo",
  paymentAmount: o.paymentAmount ?? "",

  discountAmount: o.discountAmount ?? "",
  discountPercent: "",

  refreshExchangeRate: false,
  exchangeRateOverride: "",

  details: (o.details || []).map(d => ({
    id: d.id,                            // <- debe venir en tu DTO
    productVariantId: d.productVariantId, // <- debe venir en tu DTO
    productName: d.productName,
    brandName: d.brandName,
    quantity: d.quantity,
    note: d.note ?? "",
    unitPriceOverride: d.unitPrice // conservar el precio acordado al editar cantidades
  }))
});
// lanzar búsqueda
const doProductSearch = async () => {
  const q = (prodQuery || "").trim();
  setProdError(""); setProdLoading(true);
  try {
    const items = await searchProducts2(q);
    setProdResults(items);
    setProdOpen(true);
  } catch (e) {
    setProdError(e?.message || "No se pudo buscar productos");
    setProdResults([]);
    setProdOpen(true);
  } finally {
    setProdLoading(false);
  }
};

// agregar variante seleccionada (Id=0 para que el backend la cree)
const onPickVariant = (product, variant) => {
  if (!editModel) return;
  setEditModel(m => ({
    ...m,
    details: [
      ...(m.details || []),
      {
        id: 0,
        productVariantId: variant.id,
        productName: product.name,
        brandName: product.brandName,
        quantity: 1,
        note: "",
        unitPriceOverride: "" // vacío => que recalculen por FX
      }
    ]
  }));

};

// cerrar panel al hacer click afuera
const closeProductPanel = () => { setProdOpen(false); };
  // KPIs de la página actual (no de todo el histórico)
  const kpis = useMemo(() => {
    if (!data?.items) return { totalOrders: 0, totalAmount: 0, pending: 0, delivered: 0 };
    const totalOrders = data.totalCount;
    const totalAmount = data.items.reduce((acc, o) => acc + (o.total || 0), 0);
    const pending = data.items.filter((o) => o.state === "Pending").length;
    const delivered = data.items.filter((o) => o.state === "Delivered").length;
    return { totalOrders, totalAmount, pending, delivered };
  }, [data]);

  // Acciones

  const onStartEdit = () => {
  setEditModel(makeEditable(selected));
  setEditMode(true);
  };

  const onCancelEdit = () => {
    setEditMode(false);
    setEditModel(null);
  };

  const onSaveEdit = async () => {
    if (!selected || !editModel) return;
    try {
      setSaving(true);
      const ok = await updateOrder(selected.id, buildUpdateDto(editModel));
      if (!ok) {
        alert("No se actualizaron cambios.");
        return;
      }
      // Refresh listado + resumen y cerrar panel
      const payload = await getOrders(page, pageSize, searchTerm, stateFilter);
      setData(payload);
      await loadSummary();
      setEditMode(false);
      setEditModel(null);
      setSelected(null);
    } catch (e) {
      alert(e?.response?.data?.message || e?.message || "No se pudo guardar la orden");
    } finally {
      setSaving(false);
    }
  };

  // Detalle: helpers para modificar filas
  const updateRow = (idx, patch) => {
    setEditModel(m => {
      const copy = { ...m, details: [...m.details] };
      copy.details[idx] = { ...copy.details[idx], ...patch };
      return copy;
    });
  };

  const removeRow = (idx) => {
    // regla backend: quantity=0 => eliminar
    updateRow(idx, { quantity: 0 });
  };




  const onChangeState = async (order, newState) => {
    console.log(newState)
    if (!order || order.state === newState) return;
    try {
      await updateOrderState(order.id, newState);
      // Optimistic update
      setData((prev) =>
        prev
          ? { ...prev, items: prev.items.map((it) => (it.id === order.id ? { ...it, state: newState } : it)) }
          : prev
      );
      loadSummary();
    } catch (e) {
      alert(e?.response?.data?.message || e?.message || "No se pudo actualizar el estado");
    }
  };

  const onDelete = async (order) => {
    if (!order) return;
    try {
      await deleteOrder(order.id);
      // Refrescar la página actual
      const payload = await getOrders(page, pageSize, searchTerm, stateFilter);
      setData(payload);
      loadSummary();
    } catch (e) {
      alert(e?.response?.data?.message || e?.message || "No se pudo eliminar la orden");
    } finally {
      setConfirmDelete(null);
    }
  };

  if (!canRead) return <section className="admin-premium"><div className="admin-shell">Tu cuenta no tiene permiso para consultar pedidos.</div></section>;
  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard de Ventas</h1>
          <p className="text-sm text-gray-500">Listado, KPIs y resumen por estado</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadSummary} className="px-3 py-2 rounded-xl border-2 border-[var(--tenant-color-primary)] text-sm hover:bg-gray-50">
            Refrescar resumen
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <input
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setPage(1);
          }}
          placeholder="Buscar por nombre, teléfono, email"
          className="border rounded-2xl px-3 py-2 inputRan"
        />
        <select
          value={stateFilter}
          onChange={(e) => {
            setStateFilter(e.target.value);
            setPage(1);
          }}
          className="border rounded-2xl px-3 py-2 inputRan"
        >
          <option className="border rounded-lg shadow" value="">Todos los estados</option>
          <option value="Pending">Pendiente</option>
          <option value="Approved">Aprobado</option>
          <option value="Delivered">Entregado</option>
          <option value="Cancelled">Cancelado</option>
        </select>
        <select
          value={pageSize}
          onChange={(e) => {
            setPageSize(Number(e.target.value));
            setPage(1);
          }}
          className="inputRan px-3 py-2"
        >
          {[10, 20, 50].map((n) => (
            <option key={n} value={n}>
              {n} por página
            </option>
          ))}
        </select>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard title="Pedidos (página)" value={kpis.totalOrders} />
        <KpiCard title="Monto (página)" value={formatCurrency(kpis.totalAmount)} />
        <KpiCard title="Pendientes" value={kpis.pending} />
        <KpiCard title="Entregados" value={kpis.delivered} />
      </div>

      {/* Resumen por estado (lista simple, sin librerías) */}
      {canReport && <div className="rounded-2xl  shadow-lg p-4 space-y-3 ring-2 ring-[var(--tenant-color-primary)] border-4 border-white  bg-neutral-100">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <h2 className="font-semibold">Resumen por estado (rango)</h2>
          <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2">
            <input type="date" value={summaryFrom} onChange={(e) => setSummaryFrom(e.target.value)} className="border rounded-xl px-2 py-1 inputRan" />
            <span>→</span>
            <input type="date" value={summaryTo} onChange={(e) => setSummaryTo(e.target.value)} className="border rounded-xl px-2 py-1 inputRan" />
            <button onClick={loadSummary} className="w-48 px-3 py-2 mt-4 rounded-xl border text-sm hover:bg-gray-50 btn-custom">Aplicar</button>
          </div>
        </div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {summary.map((s, i) => (
            <li key={`${s.state}-${i}`} className={`rounded-2xl p-3 shadow flex items-center justify-between ${stateBg[s.state]} `}>
              <div className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 ring-1 ${stateColors[s.state] || "bg-gray-100 text-gray-700 ring-gray-200"}`}>
                <span className="text-xs font-medium">{orderStateLabel(s.state)}</span>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500">Cantidad</p>
                <p className="font-semibold">{s.count}</p>
              </div>
            </li>
          ))}
          {summary.length === 0 && <li className="text-sm text-gray-500">Sin datos para el rango seleccionado</li>}
        </ul>
      </div>

      }
      {/* Tabla */}
      <div className="rounded-2xl  overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-neutral-700 text-white">
              <tr className="text-left">
                <Th>ID</Th>
                <Th>Fecha</Th>
                <Th>Cliente</Th>
                <Th>Teléfono</Th>
                <Th>Estado</Th>
                <Th className="text-right">Total</Th>
                <Th></Th>
              </tr>
            </thead>
            <tbody className="bg-neutral-300">
              {loading && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-gray-500">Cargando...</td>
                </tr>
              )}
              {error && !loading && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-rose-600">{error}</td>
                </tr>
              )}
              {!loading && !error && data?.items?.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-gray-500">Sin resultados</td>
                </tr>
              )}
              {data?.items?.map((o) => (
                <tr key={o.id} className="sales-state-row" data-state={o.state}>
                  <Td>#{o.id}</Td>
                  <Td>{formatDateTime(o.createdAt)}</Td>
                  <Td className="max-w-[220px] truncate">{o.customerName || "—"}</Td>
                  <Td className="max-w-[160px] truncate">{o.customerPhone || "—"}</Td>
                  <Td>
                    <div className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 ring-1 ${stateColors[o.state] || "bg-gray-100 text-gray-700 ring-gray-200"}`}>
                      <span className="text-xs font-medium">{orderStateLabel(o.state)}</span>
                    </div>
                  </Td>
                  <Td className="text-right font-semibold">{formatCurrency(o.total)}</Td>
                  <Td>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <OrderWhatsAppActions order={o} />
                      <button
                        onClick={() => setSelected(o)}
                        className="px-2.5 py-1.5 rounded-xl border text-xs btn-custom hover:bg-gray-50"
                      >
                        Ver
                      </button>
                      <div className="relative group inline-block">
                        {canProgress && <StateDropdown o={o} onChangeState={onChangeState} canCancel={canCancel} />}
                      </div>
                      {canCancel && <button
                        onClick={() => setConfirmDelete(o)}
                        className="px-2.5 py-1.5 rounded-xl border border-red-700 bg-transparent text-xs font-semibold text-red-700 cursor-pointer hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-700"
                      >
                        Eliminar
                      </button>}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Paginación */}
        <div className="flex items-center justify-between p-3 border-t bg-neutral-500">
          <p className="text-xs text-gray-500">
            Página {data?.page ?? page} de {data?.totalPages ?? 1} — {data?.totalCount ?? 0} resultados
          </p>
          <div className="flex items-center gap-2">
            <button
              className="px-3 py-1.5 rounded-xl border text-sm disabled:opacity-50 btn-custom"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={(data?.page ?? page) <= 1}
            >
              Anterior
            </button>
            <button
              className="px-3 py-1.5 rounded-xl border text-sm disabled:opacity-50 btn-custom"
              onClick={() => setPage((p) => (data?.totalPages ? Math.min(data.totalPages, p + 1) : p + 1))}
              disabled={!!data && data.page >= data.totalPages}
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>

      {/* Drawer: detalle */}
{selected && (
  <SidePanel label={`Detalle del pedido ${selected.id}`} onClose={() => { setSelected(null); setEditMode(false); setEditModel(null); }}>
    <div className="absolute right-0 top-0 h-full w-11/12 sm:w-[620px] bg-white rounded-bl-4xl border-l-4 border-[var(--tenant-color-primary)] rounded-l-4xl shadow-xl p-5 overflow-y-auto overscroll-contain">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">Orden #{selected.id}</h3>
          <p className="text-sm text-gray-500">{formatDateTime(selected.createdAt)}</p>
          <div className={`mt-2 inline-flex items-center gap-2 rounded-full px-2.5 py-1 ring-1 ${stateColors[selected.state] || "bg-gray-100 text-gray-700 ring-gray-200"}`}>
            <span className="text-xs font-medium">{orderStateLabel(selected.state)}</span>
          </div>
        </div>
        <div className="flex gap-2">
            {canEdit && (!editMode ? (
              <button className="px-2.5 py-1.5 rounded-xl border text-xs btn-custom hover:bg-gray-50" onClick={onStartEdit}>
                Editar
              </button>
            ) : (
              <>
                <button disabled={saving} className="px-2.5 py-1.5 rounded-xl border text-xs hover:bg-gray-50 btn-custom" onClick={onSaveEdit}>
                  {saving ? "Guardando..." : "Guardar"}
                </button>
                <button className="px-2.5 py-1.5 rounded-xl border text-xs btn-danger" onClick={onCancelEdit}>
                  Cancelar
                </button>
              </>
            ))}
          <button className="px-2.5 py-1.5 rounded-xl border text-xs btn-danger" onClick={() => { setSelected(null); setEditMode(false); setEditModel(null); }}>
            Cerrar
          </button>
        </div>
      </div>

      {/* Cabecera: Ver vs Editar */}
      {!editMode ? (
        <div className="mt-4 grid  grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
          <div className="rounded-xl border panel-customLight-lite p-2 px-4">
            <p className="text-gray-500">Cliente</p>
            <p className="font-medium">{selected.customerName || "—"}</p>
          </div>
          <div className="rounded-xl panel-customLight-lite  border p-2 px-4">
            <p className="text-gray-500">Teléfono</p>
            <p className="font-medium">{selected.customerPhone || "—"}</p>
          </div>
          <div className="rounded-xl panel-customLight-lite  border p-2 px-4 col-span-2 sm:col-span-1">
            <p className="text-gray-500">Direccion</p>
            <p className="font-medium">{selected.customerAddress || "—"}</p>
          </div>
          <div className="rounded-xl panel-customLight-lite  border p-2 px-4 col-span-2">
            <p className="text-gray-500">Observaciones del cliente</p>
            <p className="font-medium">{selected.customerObservations || "—"}</p>
          </div>
           {usdEnabled && <div className="rounded-xl panel-custom-lite p-2 px-4  col-span-1 self-end">
            <p className="text-gray-200">Cotizacion USD</p>
            <p className="font-semibold text-green-400 ">{formatCurrency(selected.exchangeRateAtCreation)}</p>
          </div>}
          <div className="rounded-xl panel-customLight-lite  border p-2 px-4  col-span-2">
            <p className="text-gray-500">Total</p>
            <p className="font-semibold">{formatCurrency(selected.total)}</p>
          </div>
         
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
          <label className="rounded-xl  panel-customLight  p-2 px-4 flex flex-col ">
            <span className="text-gray-500">Cliente</span>
            <input className="" value={editModel.customerName} onChange={e => setEditModel(m => ({...m, customerName: e.target.value}))} />
          </label>
          <label className="rounded-xl panel-customLight p-2 px-4 flex flex-col">
            <span className="text-gray-500">Teléfono</span>
            <input className="" value={editModel.customerPhone} onChange={e => setEditModel(m => ({...m, customerPhone: e.target.value}))} />
          </label>
          <label className="rounded-xl panel-customLight p-2 px-4 flex flex-col col-span-2 sm:col-span-1">
            <span className="text-gray-500">Dirección</span>
            <input className="" value={editModel.customerAddress} onChange={e => setEditModel(m => ({...m, customerAddress: e.target.value}))} />
          </label>
          {/* <label className="rounded-xl border p-2 px-4 flex flex-col col-span-3">
            <span className="text-gray-500">Email</span>
            <input className="" value={editModel.customerEmail} onChange={e => setEditModel(m => ({...m, customerEmail: e.target.value}))} />
          </label> */}
          <label className="rounded-xl panel-customLight p-2 px-4 flex flex-col col-span-2 sm:col-span-1">
            <span className="text-gray-500">Observaciones</span>
            <textarea className="" rows={2} value={editModel.customerObservations} onChange={e => setEditModel(m => ({...m, customerObservations: e.target.value}))} />
          </label>
          <label className="rounded-xl panel-customLight p-2 px-4 flex flex-col">
            <span className="text-gray-500">Método de pago</span>
            <input className="" value={editModel.paymentMethod} onChange={e => setEditModel(m => ({...m, paymentMethod: e.target.value}))} />
          </label>
          <label className="rounded-xl panel-customLight p-2 px-4 flex flex-col">
            <span className="text-gray-500">Monto pagado (ARS)</span>
            <MoneyInput step="0.01" className="" value={editModel.paymentAmount} onValueChange={value => setEditModel(m => ({...m, paymentAmount: value}))} />
          </label>

           <label className="rounded-xl panel-customLight p-2 px-4 flex flex-col">
            <span className="text-gray-500">Descuento (%)</span>
            <input type="number" step="0.01" className="" value={editModel.discountPercent} onChange={e => setEditModel(m => ({...m, discountPercent: e.target.value, discountAmount: ""}))} />
          </label>
          <label className="rounded-xl panel-customLight p-2 px-4 flex flex-col">
            <span className="text-gray-500">Descuento (ARS)</span>
            <MoneyInput step="0.01" className="" value={editModel.discountAmount} onValueChange={value => setEditModel(m => ({...m, discountAmount: value, discountPercent: ""}))} />
          </label>
          {usdEnabled && <div className="rounded-xl panel-custom p-2 px-4 col-span-2">
            <div className="flex items-center gap-2">
              <input className="text-green-400 bg-green-400  accent-green-400" id="fxrefresh" type="checkbox" checked={!!editModel.refreshExchangeRate} onChange={e => setEditModel(m => ({...m, refreshExchangeRate: e.target.checked}))} />
              <label htmlFor="fxrefresh" className="text-xs text-green-400">Refrescar cotización</label>
            </div>
            <label className="mt-2  block">
              <span className="text-gray-500 text-xs">cotizacion personalizada</span>
              <MoneyInput step="0.01" className="ml-2 border-2 border-[var(--tenant-color-primary)] w-24 rounded-lg bg-white" value={editModel.exchangeRateOverride} onValueChange={value => setEditModel(m => ({...m, exchangeRateOverride: value}))} />
            </label>
          </div>}
         
        </div>
      )}

      {/* Detalle */}
      {!editMode ? (
        <>
          <div className="mt-6">
            <h4 className="font-semibold mb-2">Detalle</h4>
            {selected.details?.some(d => d.historicalDataIncomplete) && <p role="status" className="mb-3 rounded-xl bg-amber-100 p-3 text-sm text-amber-900">Esta venta tiene datos históricos incompletos de antes de guardar snapshots. Los datos faltantes no se reconstruyen desde el catálogo actual.</p>}
            <div className="rounded-2xl border-3 border-[var(--tenant-color-primary)] shadow-lg  shadow-neutral-400 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-neutral-800 border-y-2 border-[var(--tenant-color-primary)]  text-white text-left">
                  <tr>
                    <Th>Producto</Th>
                    <Th>Marca</Th>
                    <Th className="text-right">Cant.</Th>
                    <Th className="text-right">P. Unit.</Th>
                    <Th className="text-right">Subtotal</Th>
                  </tr>
                </thead>
                <tbody>
                  {(selected.details || []).map((d, idx) => (
                    <tr key={idx} className="border-t">
                      <Td className="max-w-[260px]"><div className="truncate">{d.productName}</div><ComboContents detail={d} />{d.historicalDataIncomplete && <span className="text-xs font-semibold text-amber-700">Historial incompleto</span>}</Td>
                      <Td className="max-w-[260px] truncate">{d.brandName}</Td>
                      <Td className="text-right">{d.quantity}</Td>
                      <Td className="text-right">{formatCurrency(d.unitPrice)}</Td>
                      <Td className="text-right font-medium">{formatCurrency(d.totalPrice)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
       ) : (
  <>
    <div className="mt-6">
      <h4 className="font-semibold mb-2">Detalle (editable)</h4>
      <div className="rounded-2xl shadow-lg  shadow-neutral-400 overflow-x-auto">
        <table className="text-sm w-max min-w-[900px] bg-white shadow-lg">
          <thead className="bg-neutral-800 border-y-2 border-[var(--tenant-color-primary)]  text-white text-left whitespace-nowrap">
            <tr>
              <Th>Producto</Th>
              <Th>Marca</Th>
              <Th className="text-right">Cant.</Th>
              <Th className="text-right">UnitPrice Override</Th>
              <Th>Nota</Th>
              <Th></Th>
            </tr>
          </thead>
          <tbody>
            {(editModel?.details ?? []).map((d, idx) => (
              <tr key={idx} className={`border-t ${Number(d.quantity) === 0 ? "opacity-50 line-through" : ""}`}>
                <Td className="max-w-[220px] truncate">{d.productName || `#${d.productVariantId}`}</Td>
                <Td className="max-w-[200px] truncate">{d.brandName || "—"}</Td>
                <Td className="text-right">
                  <input
                    type="number"
                    min="0"
                    className="w-12 text-right"
                    value={d.quantity ?? 0}
                    onChange={(e) => updateRow(idx, { quantity: e.target.value })}
                  />
                </Td>
                <Td className="text-right">
                  <MoneyInput
                    step="0.01"
                    className=" w-28 text-right"
                    placeholder="(auto)"
                    value={d.unitPriceOverride ?? ""}
                    onValueChange={value => updateRow(idx, { unitPriceOverride: value })}
                  />
                </Td>
                <Td>
                  <input
                    className="w-full"
                    value={d.note ?? ""}
                    onChange={(e) => updateRow(idx, { note: e.target.value })}
                  />
                </Td>
                <Td className="text-right">
                  <button
                    className="px-2 py-1 rounded-lg border text-xs btn-danger"
                    onClick={() => removeRow(idx)}
                  >
                    Quitar
                  </button>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Buscar y agregar producto/variante */}
      <div className="mt-6">
        <h4 className="font-semibold mb-2">Agregar ítem</h4>

        <div className="relative">
          <div className=" flex rounded-xl border p-2 items-end bg-white">
              <label className=" text-xs mb-2">
              <span className="text-gray-500">Buscar producto</span>
              </label>
              <input
                className="inputRan w-8/12"
                placeholder="Ej: Nokia 2660, A15, Dell Pro…"
                value={prodQuery ?? ""}
                onChange={(e) => setProdQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") doProductSearch();
                }}
              />
            
            <div className=" w-24 ml-2">
              <button
                className="px-3 py-2 rounded-xl border text-sm btn-custom hover:bg-gray-50 w-full"
                onClick={doProductSearch}
                disabled={!!prodLoading}
                aria-label="Buscar productos"
              >
                {prodLoading ? "Buscando…" : "Buscar"}
              </button>
            </div>
          </div>

          {/* Panel de resultados */}
          {prodOpen && (
            <>
              <div className=""  />
              <div className="absolute z-50 mt-2 w-full rounded-2xl border  shadow-xl bg-neutral-50">
                <div className="flex panel-custom-lite items-center justify-between px-3 py-2 border-b">
                  <p className="text-sm font-medium">
                    Resultados {prodLoading ? "(cargando…)" : `(${(prodResults ?? []).length})`}
                  </p>
                  <button className="text-xs btn-danger px-2 py-1 rounded-lg border hover:bg-gray-100" onClick={closeProductPanel}>
                    Cerrar
                  </button>
                </div>

                {prodError && <p className="p-3 text-sm text-rose-600">{prodError}</p>}

                <div className="max-h-[380px] overflow-auto p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(prodResults ?? []).map((p) => {
                    const firstImg = displayMedia(p.thumbnailUrl);
                    return (
                      <div key={p.id} className="rounded-xl border-2 border-[var(--tenant-color-primary)] bg-white overflow-hidden hover:shadow transition">
                        <div className="flex gap-3 p-3">
                          <div className="w-16 h-16 rounded-lg bg-gray-100 overflow-hidden shrink-0">
                            {firstImg ? (
                              <img src={firstImg} alt={p.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full grid place-content-center text-gray-400 text-xs">Sin img</div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs text-gray-500">{p.brandName || "—"}</p>
                            <p className="text-sm font-medium truncate" title={p.name}>
                              {p.name}
                            </p>
                          </div>
                        </div>

                        <div className="border-t-2 rounded-t-xl border-[var(--tenant-color-primary)]  bg-neutral-100 p-2">
                          {(!p.variants || p.variants.length === 0) && (
                            <p className="text-xs text-gray-500 px-2 py-1">Sin variantes disponibles</p>
                          )}
                          <ul className="space-y-1">
                            {(p.variants ?? []).map((v) => (
                              <li
                                key={v.id}
                                className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-neutral-100"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs text-gray-500 truncate" title={v.sku}>
                                    {v.sku}
                                  </p>
                                  {typeof v.price === "number" && (
                                    <p className="text-md text-gray-700">Base: {formatCurrency(v.price)}</p>
                                  )}
                                </div>
                                <button
                                  className="px-2 py-1 btn-custom rounded-lg border text-xs hover:bg-gray-50"
                                  onClick={() => onPickVariant(p, v)}
                                  aria-label={`Agregar variante ${v.id}`}
                                >
                                  Agregar
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    );
                  })}

                  {!prodLoading && (prodResults ?? []).length === 0 && !prodError && (
                    <div className="col-span-full text-sm text-gray-500 px-1 py-2">No se encontraron productos.</div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
    </>
    )
    }

      {/* Acciones de estado + eliminar (se mantienen) */}
      {!editMode && (
        <div className="mt-6 flex-col items-end justify-end">
          <div className="mb-4"><OrderWhatsAppActions order={selected} /></div>
          <div className="flex gap-2">
            {["Pending", "Approved", "Delivered", "Cancelled"].map((st) => (
              <button
                key={st}
                className={`px-3 py-1.5 rounded-xl border text-xs ${stateBg[st]} ${st === selected.state ? " panel-customLight-lite !bg-[var(--tenant-color-primary)] !text-[var(--tenant-color-on-primary)]" : "cursor-pointer"}`}
                onClick={() => onChangeState(selected, st)}
              >
                {orderStateLabel(st)}
              </button>
            ))}
          </div>
          <button
            className="mt-3 px-3 py-1.5 rounded-xl border text-xs hover:bg-rose-50 btn-danger"
            onClick={() => setConfirmDelete(selected)}
          >
            Eliminar orden
          </button>
        </div>
      )}
    </div>
  </SidePanel>
)}

      {/* Confirmación de borrado */}
      {confirmDelete && createPortal(
        <div data-panel-confirmation className="admin-premium tenant-product fixed inset-0 z-[1200]" role="dialog" aria-modal="true" aria-label="Confirmar eliminación del pedido">
          <div className="absolute inset-0 bg-black/30" onClick={() => setConfirmDelete(null)} />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[92%] sm:w-[460px] bg-white rounded-2xl shadow-xl p-5">
            <h3 className="text-lg font-semibold">Eliminar orden #{confirmDelete.id}</h3>
            <p className="text-sm text-gray-600 mt-1">Esta acción no se puede deshacer. ¿Deseás continuar?</p>
            <div className="mt-5 flex justify-end gap-2">
              <button className="px-3 py-1.5 rounded-xl border text-sm" onClick={() => setConfirmDelete(null)}>
                Cancelar
              </button>
              <button className="px-3 py-1.5 rounded-xl border text-sm hover:bg-rose-50 hover:text-rose-600" onClick={() => onDelete(confirmDelete)}>
                Eliminar
              </button>
            </div>
          </div>
        </div>, document.body
      )}
    </div>
  );
}

// ======================
// Presentacionales chicos
// ======================
function Th({ children, className = "" }) {
  return <th className={`px-3 py-2 text-xs font-medium uppercase tracking-wide ${className}`}>{children}</th>;
}
function Td({ children, className = "" }) {
  return <td className={`px-3 py-2 align-middle ${className}`}>{children}</td>;
}
function KpiCard({ title, value }) {
  return (
    <div className="border p-4 panel-customLight ">
      <p className="text-xs text-gray-500 ">{title}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </div>
  );
}
