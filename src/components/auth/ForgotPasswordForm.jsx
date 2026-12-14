import { useId, useState } from "react";
import { forgotPassword } from "../../services/catalog";

const SENT = "Si el email está registrado, te enviamos un enlace para restablecer la contraseña. Revisá tu correo (también spam). El enlace vence en 1 hora.";

export default function ForgotPasswordForm({ onBack }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      await forgotPassword(email);
      setSent(true);
    } catch (error) {
      // Para no revelar si el email existe, sólo se muestran el límite de intentos y la falta de conexión.
      if (error.statusCode === 429 || !error.response) setErr(error.message);
      else setSent(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <p className="text-sm text-neutral-600">Ingresá tu email y te enviaremos un enlace para restablecer tu contraseña.</p>
      <div>
        <label htmlFor={`${id}-email`} className="block text-sm font-medium mb-1">Email</label>
        <input
          id={`${id}-email`}
          type="email"
          autoComplete="email"
          className="w-full inputRan border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--tenant-color-primary)] focus:border-transparent"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoFocus
          required
          disabled={loading}
        />
      </div>
      {sent && <div role="status" className="bg-green-50 border border-green-200 text-green-800 px-3 py-2 rounded-lg text-sm">{SENT}</div>}
      {err && <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">{err}</div>}
      <button
        type="submit"
        disabled={loading}
        className="w-full inputRanBlack text-white rounded-lg bg-yellow-400 hover:bg-yellow-300 disabled:bg-yellow-200 disabled:cursor-not-allowed active:scale-95 transition-all px-4 py-2 font-semibold"
      >
        {loading ? "Enviando..." : "Enviar enlace"}
      </button>
      <button type="button" onClick={onBack} className="w-full text-sm underline text-neutral-600 hover:text-neutral-900">Volver a iniciar sesión</button>
    </form>
  );
}
