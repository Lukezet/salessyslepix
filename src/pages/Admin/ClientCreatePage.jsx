import WhatsAppField from "../../components/Admin/WhatsAppField";
import PasswordInput from "../../components/auth/PasswordInput";
import { normalizeWhatsAppNumber } from "../../services/whatsapp";
import StoreManagementToggle from "../../components/Admin/StoreManagementToggle";
import GuideButton from "../../components/guides/GuideButton";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import BrandingEditor from "../../components/branding/BrandingEditor";
import { DEFAULT_BRANDING_THEME } from "../../components/branding/theme";
import { createPlatformCompany } from "../../services/companies";

const INITIAL = { name: "", description: "", industry: "", phoneNumber: "", whatsAppNumber: "", appointments: true, address: "", city: "", province: "", instagramUrl: "", facebookUrl: "", linkedInUrl: "", otherSocialUrl: "", adminName: "", adminEmail: "", adminPassword: "", store: false, storeInternal: false, gastronomy: false, realEstate: false, vehicles: false, interactiveMap: false, useCustomDomain: false, customDomain: "" };

export default function ClientCreatePage() {
  const navigate = useNavigate();
  const [form, setForm] = useState(INITIAL);
  const [theme, setTheme] = useState(DEFAULT_BRANDING_THEME);
  const [logoFile, setLogoFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [completed, setCompleted] = useState(false);
  const feedbackRef = useRef(null);
  const submitting = useRef(false);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event) => {
    event.preventDefault();
    if (submitting.current || completed) return;
    if (form.whatsAppNumber.trim() && !normalizeWhatsAppNumber(form.whatsAppNumber)) { setMessage("Ingresá un WhatsApp válido con código de país (8 a 15 dígitos)."); return; }
    submitting.current = true;
    setSaving(true); setMessage("");
    try {
      const { warning } = await createPlatformCompany({
        name: form.name.trim(), description: form.description.trim(), industry: form.industry.trim(), phoneNumber: form.phoneNumber.trim(), whatsAppNumber: normalizeWhatsAppNumber(form.whatsAppNumber), address: form.address.trim(), city: form.city.trim(), province: form.province.trim(), instagramUrl: form.instagramUrl.trim() || null, facebookUrl: form.facebookUrl.trim() || null, linkedInUrl: form.linkedInUrl.trim() || null, otherSocialUrl: form.otherSocialUrl.trim() || null, customDomain: form.useCustomDomain ? form.customDomain.trim() : null,
        features: { store: form.store, storeInternal: form.storeInternal, gastronomy: form.gastronomy, realEstate: form.realEstate, vehicles: form.vehicles, interactiveMap: form.realEstate && form.interactiveMap, appointments: form.realEstate && form.appointments, components: { realEstateAppointments: form.realEstate && form.appointments }, googleCalendar: false, publicExactAddress: false, customBranding: Boolean(logoFile), logoUrl: null, primaryColor: theme.primary, secondaryColor: theme.secondary, accentColor: theme.accent, surfaceColor: theme.surface, onPrimaryColor: theme.onPrimary },
        initialAdmin: { userName: form.adminName.trim(), email: form.adminEmail.trim(), password: form.adminPassword },
      }, logoFile);
      setCompleted(true);
      if (warning) setMessage(warning);
      else navigate("/admin?section=clients");
    } catch (error) { setMessage(error.message || "No se pudo crear el cliente."); }
    finally {
      submitting.current = false;
      setSaving(false);
      requestAnimationFrame(() => feedbackRef.current?.focus());
    }
  };
  return <section className="admin-premium"><div className="admin-shell space-y-7">
    <div className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="admin-title">Diseñá su próximo portal.</h1><p className="admin-subtitle mt-3">Configurá la base operativa y la identidad que verá cada visitante.</p></div><GuideButton tour="clientCreate" className="admin-secondary shrink-0" /><Link className="admin-secondary shrink-0 px-4 py-2.5 text-sm" to="/admin?section=clients">← Volver</Link></div>
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_.92fr]">
      <div data-tour="client-basics" className="admin-glass space-y-5 rounded-2xl p-5 sm:p-7">
        <div><h2 className="text-lg font-semibold text-white">Fundamentos de la empresa</h2><p className="mt-1 text-sm text-slate-400">Primero los datos operativos; luego definimos la experiencia de marca.</p></div>
        <label className="grid gap-1 text-sm font-medium">Nombre comercial<input required className="inputRan px-3 py-2" value={form.name} onChange={(e) => set("name", e.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">Descripcion<textarea required rows="3" className="inputRan px-3 py-2" value={form.description} onChange={(e) => set("description", e.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">Rubro<input className="inputRan px-3 py-2" value={form.industry} onChange={(e) => set("industry", e.target.value)} /></label>
        <fieldset data-tour="client-domain" className="space-y-2 rounded-xl border border-slate-600/60 bg-slate-950/30 p-4"><legend className="px-1 font-medium text-white">Dirección pública</legend><label className="flex items-center gap-3 text-sm text-slate-200"><input type="checkbox" checked={form.useCustomDomain} onChange={(e) => set("useCustomDomain", e.target.checked)} />Usar un dominio propio</label>{form.useCustomDomain ? <label className="grid gap-1 text-sm font-medium">Dominio contratado<input required placeholder="marca.com" className="inputRan px-3 py-2" value={form.customDomain} onChange={(e) => set("customDomain", e.target.value)} /></label> : <p className="text-sm text-slate-300">Se usará la ruta: <strong>urlpagina/{form.name.trim() || "Marca"}/Home</strong></p>}<p className="text-xs text-slate-500">El dominio se registra aquí; para producción también deberá apuntarse en DNS al servidor.</p></fieldset>
        <div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-1 text-sm font-medium">Telefono<input required className="inputRan px-3 py-2" value={form.phoneNumber} onChange={(e) => set("phoneNumber", e.target.value)} /></label><label className="grid gap-1 text-sm font-medium">Ciudad<input required className="inputRan px-3 py-2" value={form.city} onChange={(e) => set("city", e.target.value)} /></label><label className="grid gap-1 text-sm font-medium">Direccion<input required className="inputRan px-3 py-2" value={form.address} onChange={(e) => set("address", e.target.value)} /></label><label className="grid gap-1 text-sm font-medium">Provincia<input required className="inputRan px-3 py-2" value={form.province} onChange={(e) => set("province", e.target.value)} /></label></div>
        <fieldset className="rounded-xl border border-slate-600/60 bg-slate-950/30 p-4"><legend className="px-1 font-medium text-white">Redes sociales</legend><p className="mb-3 text-sm text-slate-400">Son opcionales y se mostrarán en el pie del portal.</p><div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm font-medium">Instagram<input type="url" placeholder="https://instagram.com/tuempresa" className="inputRan px-3 py-2" value={form.instagramUrl} onChange={(e) => set("instagramUrl", e.target.value)} /></label><label className="grid gap-1 text-sm font-medium">Facebook<input type="url" placeholder="https://facebook.com/tuempresa" className="inputRan px-3 py-2" value={form.facebookUrl} onChange={(e) => set("facebookUrl", e.target.value)} /></label><label className="grid gap-1 text-sm font-medium">LinkedIn<input type="url" placeholder="https://linkedin.com/company/tuempresa" className="inputRan px-3 py-2" value={form.linkedInUrl} onChange={(e) => set("linkedInUrl", e.target.value)} /></label><label className="grid gap-1 text-sm font-medium">Otra red<input type="url" placeholder="https://..." className="inputRan px-3 py-2" value={form.otherSocialUrl} onChange={(e) => set("otherSocialUrl", e.target.value)} /></label></div></fieldset>
        <fieldset data-tour="client-features" className="space-y-2"><legend className="font-medium text-white">Categorías</legend><p className="mb-3 text-sm text-slate-400">Elegí las categorías habilitadas. Sus módulos siguen la configuración general.</p><label className="flex gap-3 rounded-xl border border-slate-600/60 bg-slate-950/30 p-3 text-slate-200"><input type="checkbox" checked={form.store} onChange={(e) => set("store", e.target.checked)} /><span>Tienda <small className="block text-slate-500">Productos y categorías</small></span></label>{form.store && <StoreManagementToggle checked={form.storeInternal} onChange={(value) => set("storeInternal", value)} />}<label className="flex gap-3 rounded-xl border border-slate-600/60 bg-slate-950/30 p-3 text-slate-200"><input type="checkbox" checked={form.realEstate} onChange={(e) => set("realEstate", e.target.checked)} /><span>Inmobiliaria <small className="block text-slate-500">Publicaciones, consultas y visitas</small></span></label><label className="flex gap-3 rounded-xl border border-slate-600/60 bg-slate-950/30 p-3 text-slate-200"><input type="checkbox" checked={form.gastronomy} onChange={(e) => set("gastronomy", e.target.checked)} /><span>Gastronomía <small className="block text-slate-500">Mostrador, cocina, caja y reportes</small></span></label><label className="flex gap-3 rounded-xl border border-slate-600/60 bg-slate-950/30 p-3 text-slate-200"><input type="checkbox" checked={form.vehicles} onChange={(e) => set("vehicles", e.target.checked)} /><span>Vehículos <small className="block text-slate-500">Catálogo automotor</small></span></label>{form.realEstate && <label className="flex gap-3 rounded-xl border border-slate-600/60 bg-slate-950/30 p-3 text-slate-200"><input type="checkbox" checked={form.interactiveMap} onChange={(e) => set("interactiveMap", e.target.checked)} /><span>Mapa interactivo <small className="block text-slate-500">Ubicaciones públicas</small></span></label>}</fieldset>
        <WhatsAppField value={form.whatsAppNumber} onChange={(value) => set("whatsAppNumber", value)} />
        {form.realEstate && <label className="flex gap-3 rounded-xl border border-slate-600/60 bg-slate-950/30 p-3 text-slate-200"><input type="checkbox" checked={form.appointments} onChange={(event) => set("appointments", event.target.checked)} /><span>Coordinar visitas<small className="block text-slate-400">Permite solicitar visitas con o sin sesión. Los asesores deben cargar disponibilidad.</small></span></label>}
        <fieldset data-tour="client-admin" className="space-y-2"><legend className="font-medium">Administrador inicial</legend><label className="grid gap-1 text-sm font-medium">Nombre<input required className="inputRan px-3 py-2" value={form.adminName} onChange={(e) => set("adminName", e.target.value)} /></label><label className="grid gap-1 text-sm font-medium">Email<input required type="email" className="inputRan px-3 py-2" value={form.adminEmail} onChange={(e) => set("adminEmail", e.target.value)} /></label><label className="grid gap-1 text-sm font-medium">Contrasena<PasswordInput required minLength="12" autoComplete="new-password" className="inputRan px-3 py-2" value={form.adminPassword} onChange={(e) => set("adminPassword", e.target.value)} /></label></fieldset>
      </div>
      <div className="space-y-5"><div data-tour="client-branding" className="admin-glass rounded-2xl p-5 sm:p-6"><h2 className="text-lg font-semibold text-white">Identidad</h2><div className="mt-4"><BrandingEditor initialTheme={theme} onChange={setTheme} onLogoChange={setLogoFile} /></div></div><div className="admin-card rounded-2xl p-5"><div className="flex items-center justify-between"><h2 className="font-semibold text-white">Vista previa</h2><span className="admin-chip">En vivo</span></div><div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-white text-slate-900 shadow-xl"><div className="flex items-center justify-between p-3 font-semibold" style={{ backgroundColor: theme.primary, color: theme.onPrimary }}><span>{form.name || "Tu empresa"}</span><span>Inicio</span></div><div className="p-4 text-sm">{form.realEstate ? "Propiedades destacadas" : form.vehicles ? "Vehículos destacados" : form.store ? "Categorías de productos" : "Portal sin catálogo"}</div></div></div><button data-tour="client-submit" disabled={saving || completed} className="admin-primary w-full px-4 py-3 disabled:cursor-not-allowed disabled:opacity-60" type="submit">{completed ? "Empresa creada" : saving ? "Creando…" : "Crear empresa →"}</button>{message && <div ref={feedbackRef} tabIndex={-1} role={completed ? "status" : "alert"} className="rounded-xl border border-amber-400/50 bg-slate-950 px-4 py-3 text-sm text-white"><p>{message}</p><Link className="mt-3 inline-block underline" to="/admin?section=clients">Ver empresas</Link></div>}</div>
    </form>
  </div></section>;
}
