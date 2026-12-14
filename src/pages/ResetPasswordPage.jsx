import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PasswordInput from "../components/auth/PasswordInput";
import { resetPassword } from "../services/catalog";
import { readResetToken, validateNewPassword } from "../services/passwordRules";

const inputClass = "inputRan border border-gray-300 rounded-lg px-3 py-2";

export default function ResetPasswordPage() {
  // El token se lee una sola vez y se quita de la URL para que no quede en el historial.
  const [token] = useState(() => readResetToken(window.location.search));
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [portalSlug, setPortalSlug] = useState(null);
  useEffect(() => { window.history.replaceState(null, "", window.location.pathname); }, []);

  const submit = async (event) => {
    event.preventDefault();
    const invalid = validateNewPassword(newPassword, confirmation);
    if (invalid) return setError(invalid);
    setSaving(true); setError("");
    try {
      const data = await resetPassword({ token, newPassword });
      setPortalSlug(data?.portalSlug ?? "");
    } catch (cause) {
      setError(cause.message || "No se pudo restablecer la contraseña.");
    } finally { setSaving(false); }
  };

  const loginPath = !portalSlug || portalSlug.toLowerCase() === "lepix" ? "/" : `/${portalSlug}`;
  return <main className="grid min-h-dvh place-items-center bg-neutral-100 p-5 text-neutral-900">
    <section className="w-full max-w-md rounded-3xl bg-white p-7 shadow-xl">
      <h1 className="text-2xl font-bold">Restablecer contraseña</h1>
      {portalSlug !== null ? <>
        <p role="status" className="mt-4 text-sm">Tu contraseña se cambió. Ya podés iniciar sesión.</p>
        <Link to={loginPath} className="btn-custom mt-6 block w-full px-4 py-3 text-center">Iniciar sesión</Link>
      </> : !token ? <>
        <p role="alert" className="mt-4 text-sm">El enlace no es válido.</p>
        <Link to="/" className="mt-6 block text-sm underline">Ir al inicio</Link>
      </> : <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="grid gap-1 text-sm font-medium">Nueva contraseña<PasswordInput required minLength={12} autoComplete="new-password" className={inputClass} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">Repetir nueva contraseña<PasswordInput required minLength={12} autoComplete="new-password" className={inputClass} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></label>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button disabled={saving} className="btn-custom w-full px-4 py-3 disabled:opacity-60" type="submit">{saving ? "Guardando…" : "Guardar nueva contraseña"}</button>
      </form>}
    </section>
  </main>;
}
