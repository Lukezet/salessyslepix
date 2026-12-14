import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

// Único campo de contraseña del sitio: input + botón para mostrar/ocultar.
export default function PasswordInput({ className = "", disabled, ...props }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="relative">
      <input {...props} disabled={disabled} type={visible ? "text" : "password"} className={`${className} w-full pr-10`} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        disabled={disabled}
        aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-current opacity-60 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
      >
        <Icon aria-hidden="true" size={18} />
      </button>
    </div>
  );
}
