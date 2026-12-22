import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Archive,
  ArrowLeft,
  ClipboardList,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import SidePanel from "../../components/SidePanel";
import MeasurementUnitSelector from "../../components/Admin/MeasurementUnitSelector";
import IngredientGroupSelector from "../../components/Admin/IngredientGroupSelector";
import { useAuth } from "../../store/auth";
import { useTenantConfig } from "../../store/tenantConfig";
import { hasPermission } from "../../services/permissions";
import {
  createSubproduct,
  getIngredientGroups,
  inventoryError,
} from "../../services/inventory";
import {
  archiveIngredient,
  deleteIngredient,
  getIngredient,
  getIngredientHistory,
  listIngredients,
  reactivateIngredient,
  updateIngredient,
} from "../../services/ingredients";

const inputClass =
  "w-full rounded-lg border border-slate-600 bg-slate-900 p-3 text-white disabled:opacity-60";
const number = (value) =>
  Number(value ?? 0).toLocaleString("es-AR", { maximumFractionDigits: 3 });
const normal = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export default function IngredientsPage() {
  const session = useAuth((s) => s);
  const enabled = useTenantConfig((s) => s.isLoaded && s.features.store);
  const canManage = hasPermission(session, "inventory.manage");
  const canAdjust = hasPermission(session, "inventory.adjust");
  const [items, setItems] = useState([]);
  const [groups, setGroups] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("active");
  const [group, setGroup] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [panel, setPanel] = useState(null);
  const load = useCallback(async () => {
    const [rows, loadedGroups] = await Promise.all([
      listIngredients(),
      getIngredientGroups(),
    ]);
    setItems(rows);
    setGroups(loadedGroups);
  }, []);
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    Promise.all([listIngredients(), getIngredientGroups()])
      .then(([rows, loadedGroups]) => {
        if (current) {
          setItems(rows);
          setGroups(loadedGroups);
          setError("");
        }
      })
      .catch((cause) => {
        if (current) setError(inventoryError(cause));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [enabled]);
  const saved = async (message) => {
    setPanel(null);
    setNotice(message);
    try {
      await load();
      setError("");
    } catch (cause) {
      setError(inventoryError(cause));
    }
  };
  if (!enabled)
    return (
      <section className="admin-premium">
        <div className="admin-shell">
          Tienda no está habilitada para esta empresa.
        </div>
      </section>
    );
  const visible = items
    .filter(
      (item) => status === "all" || item.isArchived === (status === "archived"),
    )
    .filter(
      (item) =>
        group === "all" ||
        (group === "none"
          ? !item.ingredientGroupId
          : item.ingredientGroupId === Number(group)),
    )
    .filter((item) =>
      normal(`${item.name} ${item.sku}`).includes(normal(search)),
    );
  return (
    <section className="admin-premium">
      <div className="admin-shell space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link
              to="?section=products"
              className="mb-4 inline-flex items-center gap-2 text-sm text-sky-200"
            >
              <ArrowLeft size={16} />
              Volver a Productos
            </Link>
            <h1 className="admin-title">Insumos</h1>
            <p className="admin-subtitle mt-3">
              Administrá sus unidades y consultá en qué recetas se utilizan.
            </p>
          </div>
          {canManage && (
            <button
              className="admin-primary inline-flex items-center gap-2 px-4 py-3"
              onClick={() => setPanel({ mode: "create" })}
            >
              <Plus size={18} />
              Nuevo insumo
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-red-400/10 p-4 text-red-100">
            {error}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="rounded-xl bg-cyan-400/10 p-4 text-cyan-100"
          >
            {notice}
          </p>
        )}
        <div className="admin-glass space-y-4 rounded-2xl p-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="grid gap-2 text-sm">
              Buscar
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nombre o SKU"
                className={inputClass}
              />
            </label>
            <label className="grid gap-2 text-sm">
              Estado
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className={inputClass}
              >
                <option value="active">Activos</option>
                <option value="archived">Archivados</option>
                <option value="all">Todos</option>
              </select>
            </label>
            <label className="grid gap-2 text-sm">
              Grupo
              <select
                value={group}
                onChange={(e) => setGroup(e.target.value)}
                className={inputClass}
              >
                <option value="all">Todos los grupos</option>
                <option value="none">Sin grupo</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-sm text-slate-300">
            {visible.length} insumos. Archivar conserva el historial; quitar un
            insumo de una receta es una operación distinta.
          </p>
          {loading ? (
            <p role="status">Cargando insumos…</p>
          ) : (
            <div
              role="region"
              aria-label="Lista de insumos"
              tabIndex={0}
              className="max-h-[65vh] space-y-3 overflow-y-auto overscroll-contain pr-1"
            >
              {visible.map((item) => (
                <article
                  key={item.id}
                  className="admin-card space-y-3 rounded-xl p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-white">
                        {item.name}
                      </h2>
                      <p className="text-xs text-slate-300">
                        {item.sku} ·{" "}
                        {groups.find((g) => g.id === item.ingredientGroupId)
                          ?.name ?? "Sin grupo"}
                      </p>
                    </div>
                    <span className="admin-chip">
                      {item.isArchived ? "Archivado" : "Activo"}
                    </span>
                  </div>
                  <p>
                    Existencia:{" "}
                    {item.stockQuantity == null
                      ? "Sin configurar"
                      : `${number(item.stockQuantity)} ${item.measurementUnit}`}{" "}
                    · Mínimo:{" "}
                    {item.minimumStockQuantity == null
                      ? "Sin mínimo"
                      : `${number(item.minimumStockQuantity)} ${item.measurementUnit}`}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="admin-secondary inline-flex items-center gap-2 px-3 py-2"
                      onClick={() => setPanel({ mode: "view", id: item.id })}
                    >
                      <ClipboardList size={16} />
                      Ver uso e historial
                    </button>
                    {canManage && !item.isArchived && (
                      <button
                        className="admin-secondary inline-flex items-center gap-2 px-3 py-2"
                        onClick={() => setPanel({ mode: "edit", id: item.id })}
                      >
                        <Pencil size={16} />
                        Editar
                      </button>
                    )}
                    {canManage && (
                      <button
                        className="admin-secondary inline-flex items-center gap-2 px-3 py-2"
                        onClick={() =>
                          setPanel({
                            mode: item.isArchived ? "reactivate" : "archive",
                            id: item.id,
                          })
                        }
                      >
                        {item.isArchived ? (
                          <RotateCcw size={16} />
                        ) : (
                          <Archive size={16} />
                        )}
                        {item.isArchived ? "Reactivar" : "Archivar"}
                      </button>
                    )}
                    {canAdjust && (
                      <button
                        className="inline-flex items-center gap-2 rounded-xl border border-red-700 bg-transparent px-3 py-2 font-semibold text-red-700 cursor-pointer hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-700"
                        onClick={() =>
                          setPanel({ mode: "delete", id: item.id })
                        }
                      >
                        <Trash2 size={16} />
                        Eliminar
                      </button>
                    )}
                  </div>
                </article>
              ))}
              {!visible.length && (
                <p className="p-6 text-center text-slate-300">
                  No hay insumos para estos filtros.
                </p>
              )}
            </div>
          )}
        </div>
        {panel && (
          <IngredientPanel
            key={`${panel.mode}-${panel.id ?? "new"}`}
            panel={panel}
            groups={groups}
            canAdjust={canAdjust}
            canManage={canManage}
            onClose={() => setPanel(null)}
            onSaved={saved}
            onReplace={(ingredient) =>
              setPanel({ mode: "create", replacement: ingredient })
            }
          />
        )}
      </div>
    </section>
  );
}

function IngredientPanel({
  panel,
  groups,
  canAdjust,
  canManage,
  onClose,
  onSaved,
  onReplace,
}) {
  const [detail, setDetail] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(panel.mode !== "create");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState(
    panel.replacement ? `${panel.replacement.name} (nuevo)` : "",
  );
  const [unit, setUnit] = useState("unidad");
  const [group, setGroup] = useState(
    panel.replacement?.ingredientGroupId ?? null,
  );
  const [stock, setStock] = useState(canAdjust ? "" : "0");
  const [minimum, setMinimum] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [minimumReviewed, setMinimumReviewed] = useState(false);
  useEffect(() => {
    if (panel.mode === "create") return;
    let current = true;
    Promise.all([getIngredient(panel.id), getIngredientHistory(panel.id)])
      .then(([result, events]) => {
        if (!current) return;
        setDetail(result);
        setHistory(events);
        setName(result.ingredient.name);
        setUnit(result.ingredient.measurementUnit);
        setGroup(result.ingredient.ingredientGroupId);
      })
      .catch((cause) => {
        if (current) setError(inventoryError(cause));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [panel.id, panel.mode]);
  const creating = panel.mode === "create";
  const editing = panel.mode === "edit";
  const item = detail?.ingredient;
  const changedUnit = editing && item && unit !== item.measurementUnit;
  const permitted =
    creating ||
    editing ||
    panel.mode === "reactivate" ||
    (panel.mode === "archive"
      ? detail?.canArchive
      : panel.mode === "delete"
        ? detail?.canDelete
        : false);
  const changeUnit = (value) => {
    setUnit(value);
    setStock("");
    setMinimum("");
    setConfirmed(false);
    setMinimumReviewed(false);
  };
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (creating && (!name.trim() || stock === ""))
      return setError("Ingresá nombre y existencia inicial; podés indicar 0.");
    if (!creating && !reason.trim())
      return setError("Indicá el motivo del cambio.");
    if (changedUnit && (stock === "" || !confirmed || !minimumReviewed))
      return setError(
        "Confirmá la existencia real y revisá el mínimo en la nueva unidad.",
      );
    if (!creating && !editing && !confirmed)
      return setError("Revisá el efecto y confirmá para continuar.");
    setSaving(true);
    try {
      if (creating)
        await createSubproduct({
          name: name.trim(),
          measurementUnit: unit,
          ingredientGroupId: group,
          stockQuantity: Number(stock),
        });
      else if (editing)
        await updateIngredient(panel.id, {
          name: name.trim(),
          measurementUnit: unit,
          ingredientGroupId: group,
          version: item.version,
          reason: reason.trim(),
          confirmUnitCorrection: confirmed,
          correctedStockQuantity: stock === "" ? null : Number(stock),
          correctedMinimumStockQuantity:
            minimum === "" ? null : Number(minimum),
          confirmMinimumReview: minimumReviewed,
        });
      else {
        const body = { version: item.version, reason: reason.trim() };
        await (
          panel.mode === "archive"
            ? archiveIngredient
            : panel.mode === "reactivate"
              ? reactivateIngredient
              : deleteIngredient
        )(panel.id, body);
      }
      await onSaved(
        creating
          ? "Insumo creado. Vinculalo a las recetas necesarias y revisá sus cantidades; no se trasladó stock del insumo anterior."
          : "Cambio guardado y registrado en el historial.",
      );
    } catch (cause) {
      setError(inventoryError(cause));
    } finally {
      setSaving(false);
    }
  };
  const titles = {
    create: panel.replacement ? "Crear insumo de reemplazo" : "Nuevo insumo",
    edit: "Editar insumo",
    view: "Uso e historial",
    archive: "Archivar insumo",
    reactivate: "Reactivar insumo",
    delete: "Eliminar insumo",
  };
  return (
    <SidePanel
      appearance="admin"
      label={titles[panel.mode]}
      onClose={() => !saving && onClose()}
    >
      <div className="absolute right-0 top-0 h-full w-full max-w-2xl overflow-y-auto overscroll-contain bg-slate-950 p-6 text-white">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold">{titles[panel.mode]}</h2>
          <button
            className="admin-secondary p-2"
            aria-label="Cerrar gestión de insumo"
            disabled={saving}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        {loading ? (
          <p role="status" className="mt-6">
            Consultando uso y existencias…
          </p>
        ) : (
          <>
            {detail && (
              <section className="mt-5 space-y-2 rounded-xl border border-white/15 p-4">
                <h3 className="font-semibold">{item.name}</h3>
                <p className="text-sm text-slate-300">
                  Existencia actual: {number(item.stockQuantity)}{" "}
                  {item.measurementUnit} ·{" "}
                  {item.isArchived ? "Archivado" : "Activo"}
                </p>
                <p className="text-sm text-slate-300">
                  {detail.usage.historicalOrders} pedidos históricos ·{" "}
                  {detail.usage.stockAdjustments} ajustes de stock registrados ·{" "}
                  {detail.usage.usageEvents ?? 0} consumos/devoluciones registrados
                </p>
                <h4 className="pt-2 font-semibold">Dónde se usa</h4>
                {detail.usage.recipes.length ? (
                  <ul className="max-h-44 space-y-2 overflow-y-auto text-sm">
                    {detail.usage.recipes.map((recipe) => (
                      <li key={recipe.productId}>
                        {recipe.name} ·{" "}
                        {recipe.isActive
                          ? "Receta vigente"
                          : "Referencia conservada"}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-300">
                    Sin referencias en recetas.
                  </p>
                )}
                {!detail.canChangeUnit && (
                  <p className="text-sm text-amber-200">
                    La unidad no se cambia si hay referencias, consumos o
                    ajustes previos. Usá un reemplazo para conservar el
                    historial.
                  </p>
                )}
                {canManage && (
                  <button
                    type="button"
                    className="admin-secondary mt-2 px-3 py-2"
                    onClick={() => onReplace(item)}
                  >
                    Crear reemplazo
                  </button>
                )}
              </section>
            )}
            {panel.replacement && (
              <p className="mt-5 rounded-xl bg-amber-400/10 p-4 text-sm text-amber-100">
                Reemplazo de {panel.replacement.name}. El anterior conserva su
                identidad, saldo e historial. No se cambian recetas ni se
                transfieren cantidades automáticamente.
              </p>
            )}
            {panel.mode !== "view" && (creating || detail) && (
              <form onSubmit={submit} className="mt-5 space-y-5">
                {(creating || editing) && (
                  <>
                    <label className="grid gap-2 text-sm">
                      Nombre
                      <input
                        required
                        maxLength={200}
                        className={inputClass}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </label>
                    <IngredientGroupSelector
                      groups={groups}
                      value={group}
                      onChange={setGroup}
                      disabled={saving}
                    />
                    <MeasurementUnitSelector
                      value={unit}
                      onChange={changeUnit}
                      disabled={
                        saving ||
                        (!creating && (!canAdjust || !detail.canChangeUnit))
                      }
                    />
                    {creating && (
                      <label className="grid gap-2 text-sm">
                        Existencia inicial
                        <input
                          type="number"
                          min="0"
                          step="0.001"
                          max="2147483647"
                          required
                          className={inputClass}
                          value={canAdjust ? stock : "0"}
                          disabled={!canAdjust}
                          onChange={(e) => setStock(e.target.value)}
                        />
                        <span className="text-slate-300">
                          En {unit}.{" "}
                          {canAdjust
                            ? "Indicá la cantidad real; usá 0 si aún no se cargó stock."
                            : "La carga de stock requiere un encargado."}
                        </span>
                      </label>
                    )}
                    {changedUnit && (
                      <section className="space-y-4 rounded-xl border border-amber-300/40 bg-amber-300/5 p-4">
                        <h3 className="font-semibold text-amber-100">
                          Corregir unidad sin conversión automática
                        </h3>
                        <p className="text-sm text-amber-100">
                          Antes: {number(item.stockQuantity)}{" "}
                          {item.measurementUnit}. Indicá abajo la existencia
                          real en {unit}; no se conservará automáticamente el
                          mismo número.
                        </p>
                        <label className="grid gap-2 text-sm">
                          Existencia real en {unit}
                          <input
                            required
                            type="number"
                            min="0"
                            max="2147483647"
                            step="0.001"
                            className={inputClass}
                            value={stock}
                            onChange={(e) => setStock(e.target.value)}
                          />
                        </label>
                        <label className="grid gap-2 text-sm">
                          Nuevo mínimo en {unit} (opcional)
                          <input
                            type="number"
                            min="0"
                            max="2147483647"
                            step="0.001"
                            className={inputClass}
                            value={minimum}
                            onChange={(e) => setMinimum(e.target.value)}
                          />
                          <span className="text-slate-300">
                            Vacío deja el insumo sin mínimo; revisá el valor
                            anterior.
                          </span>
                        </label>
                        <label className="flex items-start gap-3 text-sm">
                          <input
                            type="checkbox"
                            checked={confirmed}
                            onChange={(e) => setConfirmed(e.target.checked)}
                          />
                          Confirmo la existencia real en la nueva unidad.
                        </label>
                        <label className="flex items-start gap-3 text-sm">
                          <input
                            type="checkbox"
                            checked={minimumReviewed}
                            onChange={(e) =>
                              setMinimumReviewed(e.target.checked)
                            }
                          />
                          Revisé el mínimo de reposición en la nueva unidad.
                        </label>
                        <p className="text-sm">
                          Después:{" "}
                          {stock === ""
                            ? "Falta confirmar cantidad"
                            : `${stock} ${unit}`}{" "}
                          · Mínimo:{" "}
                          {minimum === "" ? "Sin mínimo" : `${minimum} ${unit}`}
                        </p>
                      </section>
                    )}
                  </>
                )}
                {!creating && !editing && (
                  <>
                    <p className="text-sm text-slate-300">
                      {panel.mode === "archive"
                        ? "Se retirará de nuevas selecciones. El historial se conserva. Primero deben resolverse el stock y las recetas vigentes."
                        : panel.mode === "delete"
                          ? "Sólo se elimina un alta sin uso, referencias, stock ni mínimo pendiente. Su registro de auditoría se conserva."
                          : "Volverá a estar disponible para seleccionarlo en recetas; no se modificarán las existentes."}
                    </p>
                    {!permitted && (
                      <p className="text-sm text-amber-200">
                        Esta operación está bloqueada por el saldo, las recetas
                        o el historial indicados arriba. Resolvé esas
                        condiciones antes de continuar.
                      </p>
                    )}
                    <label className="flex items-start gap-3 text-sm">
                      <input
                        type="checkbox"
                        checked={confirmed}
                        onChange={(e) => setConfirmed(e.target.checked)}
                        disabled={!permitted}
                      />
                      Revisé el efecto y confirmo esta operación.
                    </label>
                  </>
                )}
                {!creating && (
                  <label className="grid gap-2 text-sm">
                    Motivo
                    <textarea
                      required
                      maxLength={500}
                      rows={3}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                )}
                <div className="flex gap-3 border-t border-white/10 pt-4">
                  <button
                    className="admin-primary px-4 py-3"
                    disabled={
                      saving ||
                      !permitted ||
                      (changedUnit &&
                        (!confirmed || !minimumReviewed || stock === "")) ||
                      (!creating && !editing && !confirmed)
                    }
                  >
                    {saving
                      ? "Guardando…"
                      : creating
                        ? "Crear insumo"
                        : editing
                          ? "Guardar cambios"
                          : "Confirmar"}
                  </button>
                  <button
                    type="button"
                    className="admin-secondary px-4 py-3"
                    disabled={saving}
                    onClick={onClose}
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}
            {history.length > 0 && (
              <details className="mt-6 rounded-xl border border-white/15 p-4">
                <summary className="cursor-pointer font-semibold">
                  Historial del insumo
                </summary>
                <ul className="mt-3 max-h-72 space-y-3 overflow-y-auto">
                  {history.map((event) => (
                    <li
                      key={event.id}
                      className="border-t border-white/10 pt-3 text-sm"
                    >
                      <p>
                        {eventLabels[event.action] ?? "Cambio registrado"} ·{" "}
                        {event.reason}
                      </p>
                      <p className="mt-1 text-slate-400">
                        Operador #{event.operatorId} ·{" "}
                        {new Date(
                          event.createdAt.endsWith("Z")
                            ? event.createdAt
                            : `${event.createdAt}Z`,
                        ).toLocaleString("es-AR")}
                      </p>
                      <p className="mt-2 whitespace-pre-line text-slate-300">
                        {describeChange(event)}
                      </p>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-400/10 p-3 text-red-200"
          >
            {error}
          </p>
        )}
      </div>
    </SidePanel>
  );
}

const eventLabels = {
  created: "Alta",
  updated: "Datos actualizados",
  unit_corrected: "Unidad corregida",
  archived: "Archivado",
  reactivated: "Reactivado",
  deleted: "Eliminado",
  minimum_changed: "Mínimo actualizado",
  stock_adjusted: "Stock ajustado",
  consumed: "Consumo en pedido",
  returned: "Devolución de pedido",
  purchased: "Compra",
  lost: "Pérdida",
  movement_voided: "Movimiento anulado",
};
function describeChange(event) {
  try {
    const before = JSON.parse(event.beforeJson);
    const after = JSON.parse(event.afterJson);
    const describe = (item) =>
      `${item.Name ?? "—"} · ${number(item.StockQuantity)} ${item.MeasurementUnit ?? ""} · Mínimo: ${item.MinimumStockQuantity == null ? "Sin mínimo" : number(item.MinimumStockQuantity)}`;
    return `Antes: ${describe(before)}\nDespués: ${describe(after)}`;
  } catch {
    return "Cambio registrado.";
  }
}
