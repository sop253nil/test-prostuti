import { X, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Liquid-water panel: frosted glass with slow-moving blue blobs and a moving sheen (transform/opacity only). */
export function Liquid({ className = "", children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`cm-liquid ${className}`} {...rest}>
      <span className="cm-water" aria-hidden="true"><i /><i /><i /></span>
      <div className="cm-liquid-body">{children}</div>
    </div>
  );
}

/** Centered dialog on a liquid-water card: Esc and outside-click close it, Tab stays inside, focus returns. */
export function Dialog({ title, icon: Icon, onClose, children }: { title: string; icon: LucideIcon; onClose: () => void; children: ReactNode | ((close: () => void) => ReactNode) }) {
  const [leaving, setLeaving] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(typeof document === "undefined" ? null : document.activeElement);
  const done = useRef(false);
  const close = useCallback(() => {
    if (done.current) return;
    done.current = true;
    setLeaving(true);
    window.setTimeout(() => { onClose(); (opener.current as HTMLElement | null)?.focus?.(); }, 220);
  }, [onClose]);
  useEffect(() => {
    const keys = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); close(); }
      if (e.key === "Tab" && box.current) {
        const items = [...box.current.querySelectorAll<HTMLElement>("button:not([disabled]),a[href]")];
        if (!items.length) return;
        const first = items[0]!, last = items[items.length - 1]!;
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  }, [close]);
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => setHost(document.body), []);
  useEffect(() => { if (host) box.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus(); }, [host]);
  if (!host) return null;
  // Rendered on <body> so the scrim covers the header and bottom bar too.
  return createPortal(
    <div className={`cm-scrim ${leaving ? "is-leaving" : ""}`} onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <Liquid className="cm-dialog" role="dialog" aria-modal="true" aria-label={title}>
        <div ref={box}>
          <header>
            <span className="cm-dialog-ic"><Icon size={22} aria-hidden="true" /></span>
            <h2>{title}</h2>
            <button type="button" className="cm-x" aria-label="বন্ধ করো" onClick={close}><X size={18} aria-hidden="true" /></button>
          </header>
          {typeof children === "function" ? children(close) : children}
        </div>
      </Liquid>
    </div>,
    host,
  );
}

