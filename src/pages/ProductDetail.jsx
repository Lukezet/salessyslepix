import { articleWhatsAppUrl } from "../services/whatsapp";
import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { getProductById } from "../services/catalog";
import { formatPrice } from "../utils/format";
import DetailMediaGallery from "../components/DetailMediaGallery";
import AddButton from "../components/AddButton";
import PublicationDetail from "../components/publications/PublicationDetail";
import { useCartEnabled, useTenantConfig } from "../store/tenantConfig";
import { moduleAssigned } from "../services/componentModules";

export default function ProductDetail() {
  const { id, clientSlug } = useParams();
  const [searchParams] = useSearchParams();
  const features = useTenantConfig((state) => state.features);
  const appointmentsEnabled = moduleAssigned(features, "realEstateAppointments", "realEstate");
  const isPublication = searchParams.get("publication") === "1";
  if (isPublication && clientSlug) {
    return <PublicationDetail companySlug={clientSlug} publicationSlug={id} appointmentsEnabled={appointmentsEnabled} />;
  }
  if ((features.components?.storeDetails ?? features.store) === false) return <section className="rounded-xl border border-neutral-200 bg-white p-6 text-neutral-700">El detalle de productos no está habilitado para este portal.</section>;
  return <StoreProductDetail />;
}

function StoreProductDetail() {
  const company = useTenantConfig(state => state.config);
  const cartEnabled = useCartEnabled();
  const { clientSlug } = useParams();
  const navigate = useNavigate();
  const { id } = useParams();
  const pid = Number(id);
console.log('🔄 CategoryPage mounted with cid:', pid);
const timestamp = Date.now();
console.log(`API call started  DetailProduct at ${timestamp}`);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [notFound, setNotFound] = useState(false);

  // selección de variantes por IDs globales
  const [colorId, setColorId] = useState(null);
  const [sizeId, setSizeId] = useState(null);

  useEffect(() => {
  // si todavía no hay id válido, NO dispares el fetch
  if (!Number.isFinite(pid) || pid <= 0) return;

  const ac = new AbortController(); // cancelación si cambia pid/unmount
  (async () => {
    try {
      setLoading(true);
      setErr(null);
      setNotFound(false);

      const data = await getProductById(pid, { signal: ac.signal });
      setProduct(data);

      const vs = Array.isArray(data.variants) ? data.variants : [];
      const pre = vs.find(v => v.isDefault) || vs[0] || null;
      setColorId(pre?.colorId ?? null);
      setSizeId(pre?.sizeId ?? null);
    } catch (e) {
      if (ac.signal.aborted) return; // ignorar si se canceló
      if (e?.response?.status === 404) setNotFound(true);
      else setErr("No se pudo cargar el producto.");
    } finally {
      setLoading(false);
    }
  })();

  return () => ac.abort();
}, [pid]);

  const EMPTY = Object.freeze([]);
  const variants = product?.variants ?? EMPTY;

  // Opciones de color únicas (por colorId)
  const colorOptions = useMemo(() => {
    const map = new Map();
    for (const v of variants) {
      if (v.colorId && !map.has(v.colorId)) {
        map.set(v.colorId, {
          id: v.colorId,
          name: v.colorName,
          code: v.colorCode,
          hex: v.colorHex,
          tailwind: v.colorTailwind
        });
      }
    }
    return Array.from(map.values());
  }, [variants]);

  // Opciones de tamaño según color elegido (si hay)
  const sizeOptions = useMemo(() => {
    const list = variants
      .filter(v => !colorId || v.colorId === colorId)
      .map(v => ({
        id: v.sizeId,
        name: v.sizeName,
        code: v.sizeCode,
        group: v.sizeGroup
      }))
      .filter(s => s.id != null);
    // unique por id
    const map = new Map();
    for (const s of list) if (!map.has(s.id)) map.set(s.id, s);
    return Array.from(map.values());
  }, [variants, colorId]);

  // variante seleccionada
  const selectedVariant = useMemo(() => {
    if (!variants.length) return null;

    // 1) match color+size exacto
    let sel = variants.find(v =>
      (colorId == null || v.colorId === colorId) &&
      (sizeId == null || v.sizeId === sizeId)
    );
    // 2) fallback solo color
    if (!sel && colorId != null) sel = variants.find(v => v.colorId === colorId);
    // 3) fallback primera
    return sel || variants[0] || null;
  }, [variants, colorId, sizeId]);

  const productImages = product?.images ?? EMPTY;

  // Galería (strings) desde la variante
const gallery = useMemo(() => {
  const imgs = selectedVariant?.images?.length ? selectedVariant.images : productImages;
  return imgs.map(i => (typeof i === "string" ? i : i?.url)).filter(Boolean);
}, [selectedVariant, productImages]);

  // Precio mostrado (viene calculado del back: v.price = override ?? product.price)
  const displayPrice = selectedVariant?.price ?? product?.price ?? 0;

  if (notFound) return <p>Producto no encontrado.</p>;

  const contactUrl = company?.slug === clientSlug ? articleWhatsAppUrl(company.whatsAppNumber, product?.name, new URL(`/${encodeURIComponent(clientSlug)}/product/${pid}`, window.location.origin).href) : null;
  return (
    <article className="relative md: xl:mx-52 grid md:grid-cols-2 gap-6">
      <button
        onClick={() => navigate(-1)}
        className="fixed flex justify-center items-center opacity-80 hover:opacity-100 top-18 right-4 w-10 h-10 btn-custom z-10"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="size-6">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
        </svg>
      </button>

      {/* Columna imágenes */}
      <div>
        {loading ? (
          <div className="h-72 w-full rounded-xl bg-neutral-200 animate-pulse" />
        ) : product ? (
          <>
          <DetailMediaGallery key={selectedVariant?.id ?? "no-variant"} images={gallery} alt={product.name} urls={product.videoUrls ?? []} category="store" />
          </>
        ) : null}
      </div>

      {/* Columna info */}
      <div className="mx-4">
        <div className="mb-2 flex items-center justify-between">
          <h1 className="text-2xl font-semibold">
            {loading ? "Cargando..." : product?.name ?? "Producto"}
          </h1>
          {err && <span className="text-sm text-red-600">{err}</span>}
        </div>

        {/* Precio */}
        <div className="text-2xl mb-4">
          {loading ? "—" : formatPrice(displayPrice)}
          {selectedVariant?.comboSeparatePrice != null && <p className="mt-1 text-sm text-neutral-600">Por separado: {formatPrice(selectedVariant.comboSeparatePrice)}{selectedVariant.comboSeparatePrice > displayPrice && <> · Ahorrás: {formatPrice(selectedVariant.comboSeparatePrice - displayPrice)}</>}</p>}
        </div>

        {/* Selectores de variantes */}
        {!loading && variants.length > 0 && (
          <div className="mb-4 space-y-3">
            {/* Colores */}
            {colorOptions.length > 0 && (
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-sm text-neutral-600">Color:</span>
                <div className="flex gap-2 flex-wrap">
                  {colorOptions.map(opt => {
                    const active = opt.id === colorId;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => { setColorId(opt.id); setSizeId(null); }}
                        className={`flex items-center gap-2 px-3 py-1 rounded-full border text-sm transition
                          ${active ? "bg-black text-white border-black" : "bg-white hover:bg-neutral-100 border-neutral-300"}`}
                        aria-label={opt.name}
                        title={opt.name}
                      >
                        <span
                          className="inline-block w-4 h-4 rounded border"
                          style={{ backgroundColor: opt.hex || "#000" }}
                        />
                        <span>{opt.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tamaños (si existen) */}
            {sizeOptions.length > 0 && (
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-sm text-neutral-600">Tamaño:</span>
                <div className="flex gap-2 flex-wrap">
                  {sizeOptions.map(opt => {
                    const label = opt.group ? `${opt.name} • ${opt.group}` : opt.name;
                    const active = opt.id === sizeId;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSizeId(opt.id)}
                        className={`px-3 py-1 rounded-full border text-sm transition
                          ${active ? "bg-black text-white border-black" : "bg-white hover:bg-neutral-100 border-neutral-300"}`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Marca + descripción + agregar */}
        <div className="w-full flex items-center justify-between bg-neutral-200 min-h-24 shadow-xl rounded-2xl pr-4 pb-3">
          <div className="mt-3 ml-3">
            <p className="mb-1 text-neutral-700">
              Marca:{" "}
              <span className="text-xl font-semibold">{loading ? "—" : product?.brandName}</span>
            </p>
            {/* SKU visible chiquito si hay variante */}
            {selectedVariant?.sku && (
              <p className="text-[11px] text-neutral-600 mb-2">SKU: <code>{selectedVariant.sku}</code></p>
            )}
            <p className="mb-4 text-neutral-700">
              {loading ? "Cargando descripción..." : product?.description}
            </p>
          </div>

          {!loading && product && !cartEnabled && selectedVariant?.isDisabled && <p className="text-sm font-semibold text-neutral-700">Sin stock</p>}
          {!loading && product && cartEnabled && (
            <div  className="flex flex-col justify-center items-start">
               <label htmlFor="AddButton" className="text-xs">
                  {selectedVariant?.isDisabled ? "Sin stock" : "Agregar al carrito"}
                </label>
                  {selectedVariant?.isDisabled ? (
                <button
                  type="button"
                  className="px-3 py-2 rounded-xl border-2 text-xl opacity-60 cursor-not-allowed"
                  disabled
                >
                  Sin stock
                </button>
              ) : (<AddButton 
                product={{
                  id: product.id,
                  name: product.name,
                  brandName: product.brandName,
                  description: product.description,
                  // Lo que realmente se usa al agregar:
                  price: displayPrice,
                  images: gallery, // strings para tu Card/Cart
                  // Datos de la variante seleccionada:
                  variantId: selectedVariant?.id ?? null,
                  sku: selectedVariant?.sku ?? null,
                  colorId: selectedVariant?.colorId ?? null,
                  colorName: selectedVariant?.colorName ?? null,
                  colorHex: selectedVariant?.colorHex ?? null,
                  sizeId: selectedVariant?.sizeId ?? null,
                  sizeName: selectedVariant?.sizeName ?? null,
                  // Nombre “bonito” con atributos
                  displayName:
                    selectedVariant
                      ? `${product.name}${
                          selectedVariant.colorName ? ` ${selectedVariant.colorName}` : ""
                        }${selectedVariant.sizeName ? ` ${selectedVariant.sizeName}` : ""}`.trim()
                      : product.name,
                }}
              />)}
            </div>
          )}
          {contactUrl && <a href={contactUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex rounded-xl bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800">Contactar por WhatsApp</a>}
        </div>
      </div>
    </article>
  );
}
