import { createPortal } from "react-dom";
import { useParams } from "react-router-dom";
import LoginForm from "./LoginForm";

export default function Login({ open, onClose }) {
  const { clientSlug } = useParams();

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm supports-[backdrop-filter]:bg-black/20">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-5 relative">
        <button
          onClick={() => onClose?.()}
          className="absolute top-2 right-2 rounded-full p-1 hover:bg-gray-100 transition-colors"
          aria-label="Cerrar"
        >
          ✕
        </button>

        <h2 className="text-xl font-semibold mb-4">Iniciar sesión</h2>

        <LoginForm portalSlug={clientSlug ?? "lepix"} onSuccess={onClose} />
      </div>
    </div>
    , document.body
  );
}
