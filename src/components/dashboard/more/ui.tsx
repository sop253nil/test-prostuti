import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useT } from "./i18n";

/** Stroke icon in the reference page's 24px grid. */
export const Ico = ({ children, className }: { children: ReactNode; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const Chevron = () => (
  <Ico className="mp-chev"><path d="M9 5l7 7-7 7" /></Ico>
);

export const tile = (c1: string, c2: string) => ({ "--c1": c1, "--c2": c2 }) as CSSProperties;

/* ---- toast: one short message at a time, shown by whichever page is open ---- */
let toastState = { text: "", id: 0 };
const toastListeners = new Set<() => void>();
export function showToast(text: string) {
  toastState = { text, id: toastState.id + 1 };
  toastListeners.forEach((listener) => listener());
}
const subscribeToast = (listener: () => void) => {
  toastListeners.add(listener);
  return () => void toastListeners.delete(listener);
};

function ToastHost() {
  const toast = useSyncExternalStore(subscribeToast, () => toastState, () => toastState);
  const [seen, setSeen] = useState(toast.id);
  const visible = toast.id !== seen;
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => setSeen(toast.id), 2400);
    return () => window.clearTimeout(timer);
  }, [toast.id, visible]);
  return createPortal(
    <div className="mp mp-layer">
      <div className={`mp-toast${visible ? " mp-on" : ""}`} role="status">{toast.text}</div>
    </div>,
    document.body,
  );
}

/** Frame shared by every page opened from the More page: back button, title and staggered content. */
export function MoreView({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useT();
  return (
    <section className="mp mp-view" aria-labelledby="mp-title">
      <div className="mp-top mp-stg">
        <Link className="mp-bk" to="/dashboard/$section" params={{ section: "more" }} aria-label={t("ফিরে যাও")}>
          <Ico><path d="M19 12H5M11 5l-7 7 7 7" /></Ico>
        </Link>
        <h1 id="mp-title">{t(title)}</h1>
      </div>
      <div className="mp-stg mp-body">{children}</div>
      <ToastHost />
    </section>
  );
}

/** Bottom sheet for confirmations; closes on the backdrop and on Escape. */
export function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const sheet = useRef<HTMLDivElement>(null);
  // The content stays while the sheet slides away.
  const [content, setContent] = useState(open);
  useEffect(() => {
    if (open) {
      setContent(true);
      return;
    }
    const timer = window.setTimeout(() => setContent(false), 500);
    return () => window.clearTimeout(timer);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focus = window.setTimeout(() => (sheet.current?.querySelector<HTMLElement>("input") ?? sheet.current)?.focus(), 60);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focus);
      document.removeEventListener("keydown", onKeyDown);
      opener?.focus();
    };
  }, [open, onClose]);

  return createPortal(
    <div className="mp mp-layer">
      <div className={`mp-ovl${open ? " mp-on" : ""}`} inert={!open} onClick={(event) => event.target === event.currentTarget && onClose()}>
        <div className="mp-sheet" ref={sheet} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
          <div className="mp-gr" />
          {(open || content) && children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export const SheetIcon = ({ c1, c2, children }: { c1: string; c2: string; children: ReactNode }) => (
  <div className="mp-sic" style={tile(c1, c2)}><svg viewBox="0 0 24 24" aria-hidden="true">{children}</svg></div>
);
