import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { orderStateLabel } from "../utils/orderState";

const STATUS = ["Pending", "Approved", "Delivered", "Cancelled"];

export default function StateDropdown({ o, onChangeState, canCancel = false }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const trigger = useRef(null);
  const menu = useRef(null);
  const options = STATUS.filter(st => canCancel || (st !== "Cancelled" && o.state !== "Cancelled"));

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const button = trigger.current?.getBoundingClientRect();
      const popup = menu.current;
      if (!button || !popup) return;
      const width = popup.offsetWidth || 160;
      const height = popup.offsetHeight || options.length * 38 + 8;
      const margin = 8;
      const below = window.innerHeight - button.bottom - margin;
      const above = button.top - margin;
      const top = below < height && above > below ? Math.max(margin, button.top - height - 4) : Math.min(button.bottom + 4, Math.max(margin, window.innerHeight - height - margin));
      setPosition({ top, left: Math.max(margin, Math.min(button.right - width, window.innerWidth - width - margin)), maxHeight: Math.max(0, window.innerHeight - 2 * margin) });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = e => { if (!trigger.current?.contains(e.target) && !menu.current?.contains(e.target)) setOpen(false); };
    const onKey = e => { if (e.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDocClick); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return <>
    <button ref={trigger} type="button" aria-expanded={open} aria-haspopup="menu" className="px-2.5 py-1.5 rounded-xl border-2 text-xs hover:bg-gray-50 btn-custom" onClick={e => { e.stopPropagation(); setPosition(null); setOpen(value => !value); }}>
      Estado ▾
    </button>
    {open && createPortal(<div ref={menu} role="menu" style={{ position: "fixed", top: position?.top ?? 0, left: position?.left ?? 0, maxHeight: position?.maxHeight, visibility: position ? "visible" : "hidden" }} className="z-[950] min-w-[160px] overflow-y-auto rounded-xl border bg-white p-1 text-slate-900 shadow-xl">
      {options.map(st => <button type="button" role="menuitem" key={st} onClick={e => { e.stopPropagation(); onChangeState(o, st); setOpen(false); }} className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm hover:bg-amber-300 ${st === o.state ? "opacity-60" : ""}`}>
        {orderStateLabel(st)}
      </button>)}
    </div>, document.body)}
  </>;
}
