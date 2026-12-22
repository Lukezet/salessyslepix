import { useState, useRef } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useCartEnabled, useTenantConfig } from "../store/tenantConfig";
import { useTenantPath } from "../utils/tenantPath";
import { useCart } from "../store/cart";
import { createOrder, getEmpresaPhoneNumber  } from "../services/catalog";
import { formatPrice } from "../utils/format";
import { isVisitorPreview as getVisitorPreviewMode } from "../utils/visitorPreview";
import { useAuth } from "../store/auth";
import { hasPermission } from "../services/permissions";

export default function Checkout() {
  const location = useLocation();
  const internalStore = useTenantConfig((s) => s.features.storeInternal);
  const session = useAuth(s => s);
  const cartEnabled = useCartEnabled();
  const isLoaded = useTenantConfig((s) => s.isLoaded);
  const tenantPath = useTenantPath();
  const ordersPath = location.pathname.replace(/\/checkout\/?$/, "/ordersDashboard");
  const isVisitorPreview = getVisitorPreviewMode(location.search);
  const items = useCart((s) => s.items);
  const totalAmount = useCart((s) => s.totalAmount());
  const clear = useCart((s) => s.clear);
  const cartScope = useCart((s) => s.scope);

  const request = useRef(null);
  const [loading, setLoading] = useState(false);
  const [ok, setOk] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    notes: ""
  });

  const generarMensaje = () => {
    let msg = `¡Hola! Te paso el resumen de mi pedido:\n\n`;
    msg += `🧑 Nombre: ${form.name}\n📞 Teléfono: ${form.phone}\n📍 Dirección: ${form.address}\n📝 Observaciones: ${form.notes || "-"}\n\n`;
    msg += `🛍 Productos:\n`;

    for (const i of items) {
      msg += `• ${i.quantity} x ${i.product.name} (${formatPrice(i.product.price * i.quantity)})\n`;
      if (i.product.color) msg += `  - Color: ${i.product.color}\n`;
      if (i.product.size) msg += `  - Tamaño: ${i.product.size}\n`;
      if (i.note) msg += `  - Nota: ${i.note}\n`;
    }

    msg += `\n💰 Total: ${formatPrice(totalAmount)}\n\n`;
    msg += `Quedo atento a tu confirmación. ¡Gracias! 🙌`;

    return msg;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (loading || isVisitorPreview || !items.length) return;
    setLoading(true);

    try {
      const payload = {
        customerName: form.name,
        customerEmail: form.email,
        customerPhone: form.phone,
        customerAddress: form.address,
        customerObservations: form.notes,
        paymentMethod: "Efectivo", // opcional
        paymentAmount: 0,
        discountPercent: 0,
        details: items.map((i) => ({
          productVariantId: i.product.variantId,
          quantity: i.quantity,
          note: i.note || ""
        }))
      };
      
      console.log("items del carrito:", items.map(i => ({
        name: i.product.name,
        variantId: i.product.variantId,
        fullProduct: i.product
      })));

      const phone = internalStore ? null : await getEmpresaPhoneNumber();
      if (useCart.getState().scope !== cartScope) throw new Error("La tienda cambió. Revisá el carrito de la tienda actual antes de enviar el pedido.");
      const fingerprint = JSON.stringify({ cartScope, payload });
      if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, key: crypto.randomUUID() };
      const order = await createOrder(payload, request.current.key);

      clear(cartScope);
      if (useCart.getState().scope !== cartScope) return;
      setOrderId(order.id);
      setOk(true);
      if (!internalStore) {
        const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(generarMensaje())}`;
        window.open(waUrl, "_blank");
      }
    } catch (err) {
      console.error("Error al crear la orden", err);
      alert(err?.response?.data?.message || err?.message || "Ocurrió un error al crear la orden.");
    } finally {
      setLoading(false);
    }
  };

  if (isLoaded && !cartEnabled) return <Navigate to={`${tenantPath("/home")}${isVisitorPreview ? "?preview=1" : ""}`} replace />;
  if (internalStore && !hasPermission(session, "orders.create")) {
    return <div className="space-y-3"><h1 className="text-2xl font-semibold">Acceso restringido</h1><p>Tu cuenta no tiene permiso para solicitar pedidos en esta empresa.</p></div>;
  }
  if (ok) {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">{internalStore ? `Pedido #${orderId} creado` : "¡Gracias!"}</h1>
        <p>{internalStore ? "El pedido quedó aprobado. Podés gestionarlo o cancelarlo desde el panel de pedidos." : "Tu pedido fue enviado. Te contactaremos a la brevedad."}</p>
        {internalStore && <Link to={ordersPath} className="inline-block underline">Ver pedidos</Link>}
        {internalStore && <Link to={location.pathname.replace(/\/checkout\/?$/, "") || "/"} className="ml-4 inline-block underline">Seguir cargando</Link>}
      </div>
    );
  }

  if (isVisitorPreview) {
    return <section className="max-w-xl rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950">
      <h1 className="text-xl font-semibold">Envío deshabilitado en vista previa</h1>
      <p className="mt-2 text-sm">Esta demostración no permite abrir ni enviar formularios de pedido.</p>
    </section>;
  }

  return (
    <section className="max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold mb-4">{internalStore ? "Crear pedido interno" : "Datos de contacto"}</h1>
      <form className="space-y-3" onSubmit={onSubmit}>
        <div>
          <label className="block text-sm mb-1">{internalStore ? "Nombre del comprador o solicitante" : "Nombre"}</label>
          <input
            required
            className="w-full border rounded px-3 h-10"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        {!internalStore && <div>
          <label className="block text-sm mb-1">Email</label>
          <input
            required
            type="email"
            className="w-full border rounded px-3 h-10"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>}
        <div>
          <label className="block text-sm mb-1">{internalStore ? "Teléfono (opcional)" : "Teléfono"}</label>
          <input
            required={!internalStore}
            className="w-full border rounded px-3 h-10"
            placeholder="Ej: 1123456789"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-sm mb-1">{internalStore ? "Dirección (opcional)" : "Dirección"}</label>
          <input
            className="w-full border rounded px-3 h-10"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-sm mb-1">Observaciones</label>
          <textarea
            className="w-full border rounded px-3 py-2"
            rows="3"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>
        <button
          type="submit"
          disabled={loading || isVisitorPreview || !items.length}
          title={isVisitorPreview ? "El envío de pedidos está deshabilitado en la previsualización." : undefined}
          className="btn-custom px-4 py-2 rounded-xl border hover:shadow disabled:opacity-50 active:scale-95"
        >
          {isVisitorPreview ? "Envío deshabilitado en vista previa" : loading ? "Guardando..." : internalStore ? "Crear pedido aprobado" : "Enviar pedido"}
        </button>
      </form>
    </section>
  );
}
