import { useId, useState } from "react";
import { useAuth } from "../../store/auth";
import PasswordInput from "./PasswordInput";
import ForgotPasswordForm from "./ForgotPasswordForm";

export default function LoginForm({ portalSlug, onSuccess }) {
  const login = useAuth((s) => s.login);
  const id = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [forgot, setForgot] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      await login(email, password, portalSlug);
      onSuccess?.();
    } catch (error) {
      // El interceptor ya procesó el error; sólo mostramos su mensaje.
      setErr(error.message || "Error al iniciar sesión");
    } finally {
      setLoading(false);
    }
  };

  if (forgot) return <ForgotPasswordForm onBack={() => setForgot(false)} />;

  return (
    <form onSubmit={onSubmit} className="space-y-3">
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

      <div>
        <label htmlFor={`${id}-password`} className="block text-sm font-medium mb-1">Contraseña</label>
        <PasswordInput
          id={`${id}-password`}
          autoComplete="current-password"
          className="w-full inputRan border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--tenant-color-primary)] focus:border-transparent"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          disabled={loading}
        />
      </div>

      <button type="button" onClick={() => setForgot(true)} className="text-sm underline text-neutral-600 hover:text-neutral-900">¿Olvidaste tu contraseña?</button>

      {err && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">
          {err}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full mt-4 inputRanBlack text-white rounded-lg bg-yellow-400 hover:bg-yellow-300 disabled:bg-yellow-200 disabled:cursor-not-allowed active:scale-95 transition-all px-4 py-2 font-semibold"
      >
        {loading ? "Ingresando..." : "Entrar"}
      </button>
    </form>
  );
}
