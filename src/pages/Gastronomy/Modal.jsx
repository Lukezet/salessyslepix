import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

// Diálogo accesible: foco atrapado, Escape cierra y el foco vuelve a quien lo abrió.
export default function Modal({ title, onClose, children, maxWidth = "28rem" }) {
  const box = useRef(null);
  const close = useRef(onClose);
  const titleId = useId();
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const previous = document.activeElement;
    const node = box.current;
    const items = () => [...node.querySelectorAll(FOCUSABLE)].filter((el) => !el.matches(":disabled"));
    (items()[0] ?? node).focus();
    const onKey = (event) => {
      if (event.key === "Escape") { event.stopPropagation(); close.current(); return; }
      if (event.key !== "Tab") return;
      const list = items();
      if (!list.length) { event.preventDefault(); return; }
      const first = list[0], last = list[list.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    node.addEventListener("keydown", onKey);
    return () => { node.removeEventListener("keydown", onKey); previous?.focus?.(); };
  }, []);
  return createPortal(
    <div className="gx tenant-product tenant-admin gx-modal" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="gx-modal-box" style={{ maxWidth }}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-xl font-bold">{title}</h2>
          <button type="button" className="admin-secondary gx-touch px-3" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        {children}
      </div>
    </div>, document.body);
}
