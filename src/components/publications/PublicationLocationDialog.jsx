import { useEffect, useRef, useState } from "react";
import { hasLocationCoordinates, toLocationPayload } from "../../services/publicationLocation";
import { setPublicationLocation } from "../../services/publications";
import PropertyLocationPicker from "../realestate/PropertyLocationPicker";

const EMPTY_LOCATION = {
  address: "", street: "", streetNumber: "", locality: "", province: "",
  addressLatitude: null, addressLongitude: null, pinLatitude: null, pinLongitude: null,
};

export default function PublicationLocationDialog({ publication, onClose, onSaved }) {
  const [location, setLocation] = useState(EMPTY_LOCATION);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event) => { if (event.key === "Escape") onCloseRef.current(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  const submit = async () => {
    if (saving || !hasLocationCoordinates(location)) return;
    setSaving(true); setError("");
    try {
      await setPublicationLocation(publication.id, toLocationPayload(location));
      onSaved(publication.id);
    } catch (reason) {
      setError(reason.response?.data?.error || "No se pudo guardar la ubicación. Probá de nuevo.");
      setSaving(false);
    }
  };
  return <div className="fixed inset-0 z-[1000] overflow-y-auto bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="publication-location-title">
    <div className="mx-auto mt-8 max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
      <h2 id="publication-location-title" className="text-xl font-bold">Ubicar en el mapa</h2>
      <p className="mt-1 text-sm text-neutral-600">{publication.title}</p>
      <div className="mt-4"><PropertyLocationPicker value={location} onChange={setLocation} /></div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button ref={closeRef} type="button" disabled={saving} onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2">Cancelar</button>
        <button type="button" disabled={saving || !hasLocationCoordinates(location)} onClick={submit} className="btn-custom rounded-lg px-4 py-2">{saving ? "Guardando…" : "Guardar ubicación"}</button>
      </div>
    </div>
  </div>;
}
