import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Small dialog used by the admin pages: fades in, traps Tab, closes on Esc or a click outside, and returns focus. */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const [leaving, setLeaving] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(typeof document === "undefined" ? null : document.activeElement);
  const closing = useRef(false);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    setLeaving(true);
    window.setTimeout(() => { onClose(); (opener.current as HTMLElement | null)?.focus?.(); }, 200);
  };

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.stopPropagation(); close(); }
      if (event.key === "Tab" && box.current) {
        const items = [...box.current.querySelectorAll<HTMLElement>("button:not([disabled]),input,textarea,select,a[href]")];
        if (!items.length) return;
        const first = items[0]!; const last = items[items.length - 1]!;
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", keys, true);
    const lock = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const field = box.current?.querySelector<HTMLElement>("input,textarea,select") ?? box.current?.querySelector<HTMLElement>("button");
    field?.focus();
    return () => { document.removeEventListener("keydown", keys, true); document.body.style.overflow = lock; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`stu-modal ${leaving ? "is-leaving" : ""}`} role="presentation">
      <button type="button" className="stu-back" tabIndex={-1} aria-label="বন্ধ করো" onClick={close} />
      <div ref={box} className={`stu-card alv-dlg ${wide ? "is-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="alv-dlg-head">
          <h2>{title}</h2>
          <button type="button" className="stu-x" aria-label="বন্ধ করো" onClick={close}><X size={20} aria-hidden="true" /></button>
        </header>
        {children}
      </div>
    </div>
  );
}
