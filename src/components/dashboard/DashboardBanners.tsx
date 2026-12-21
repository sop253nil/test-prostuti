import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Megaphone, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Dialog } from "@/components/common/Liquid";
import { bannersQuery, bannerUrl, popupDue, type PublicBanner } from "@/lib/banners";

const SLIDE_MS = 5000;

function Picture({ b, className }: { b: PublicBanner; className?: string }) {
  return (
    <picture>
      {b.mobilePath ? <source media="(max-width: 640px)" srcSet={bannerUrl(b.mobilePath)} /> : null}
      <img className={className} src={bannerUrl(b.desktopPath)} alt={b.title} draggable={false} />
    </picture>
  );
}

/** The banner area at the top of the student dashboard: slides on its own, tap a banner to read its description. */
export function BannerCarousel({ kind = "banner" }: { kind?: "banner" | "home" }) {
  const { data } = useQuery(bannersQuery);
  const list = (data ?? []).filter((b) => b.kind === kind);
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState<PublicBanner | null>(null);
  const [paused, setPaused] = useState(false);
  const count = list.length;
  const index = count ? at % count : 0;
  const go = useCallback((n: number) => setAt((v) => (count ? (v + n + count) % count : 0)), [count]);

  useEffect(() => {
    if (count < 2 || paused || open) return;
    const t = window.setInterval(() => { if (!document.hidden) go(1); }, SLIDE_MS);
    return () => window.clearInterval(t);
  }, [count, paused, open, go, index]);

  if (count === 0) return null;
  return (
    <section className={`bn ${kind === "home" ? "is-home" : ""}`} aria-roledescription="carousel" aria-label="ব্যানার" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="bn-track" style={{ transform: `translate3d(${-index * 100}%,0,0)` }}>
        {list.map((b, i) => (
          <button key={b.id} type="button" className="bn-slide" aria-hidden={i !== index} tabIndex={i === index ? 0 : -1} aria-label={`${b.title} — বিবরণ দেখো`} onClick={() => setOpen(b)}>
            <Picture b={b} />
          </button>
        ))}
      </div>
      {count > 1 ? (
        <>
          <button type="button" className="bn-nav is-prev" aria-label="আগের ব্যানার" onClick={() => go(-1)}><ChevronLeft size={20} aria-hidden="true" /></button>
          <button type="button" className="bn-nav is-next" aria-label="পরের ব্যানার" onClick={() => go(1)}><ChevronRight size={20} aria-hidden="true" /></button>
          <div className="bn-dots" role="tablist" aria-label="ব্যানার বাছাই">
            {list.map((b, i) => <button key={b.id} type="button" role="tab" aria-selected={i === index} aria-label={`ব্যানার ${i + 1}`} className={i === index ? "is-on" : ""} onClick={() => setAt(i)} />)}
          </div>
        </>
      ) : null}
      {open ? (
        <Dialog title={open.title || "ব্যানার"} icon={Megaphone} onClose={() => setOpen(null)}>
          <div className="bn-detail">
            {open.detailPath ? <img src={bannerUrl(open.detailPath)} alt={open.title} draggable={false} /> : <Picture b={open} />}
            {open.description ? <p>{open.description}</p> : <p className="is-empty">এই ব্যানারের আলাদা কোনো বিবরণ নেই।</p>}
          </div>
        </Dialog>
      ) : null}
    </section>
  );
}

const lastKey = (userId: string, id: string) => `prostuti-popup:${userId}:${id}`;

/** Timed popup: appears by itself every few hours (admin sets it), stays a few seconds, and can be closed with the cross. */
export function PopupBanner({ userId }: { userId: string }) {
  const { data } = useQuery(bannersQuery);
  const popup = (data ?? []).find((b) => b.kind === "popup") ?? null;
  const [shown, setShown] = useState<PublicBanner | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const asked = useRef<string>("");
  useEffect(() => setHost(document.body), []);

  const close = useCallback(() => {
    setLeaving(true);
    window.setTimeout(() => { setShown(null); setLeaving(false); }, 260);
  }, []);

  useEffect(() => {
    if (!popup || asked.current === popup.id) return;
    asked.current = popup.id;
    let last: number | null = null;
    try { const raw = localStorage.getItem(lastKey(userId, popup.id)); last = raw ? Number(raw) : null; } catch { /* private mode: show once per visit */ }
    if (!popupDue(last, popup.gapHours)) return;
    const t = window.setTimeout(() => {
      try { localStorage.setItem(lastKey(userId, popup.id), String(Date.now())); } catch { /* ignore */ }
      setShown(popup);
    }, 1200);
    return () => { window.clearTimeout(t); asked.current = ""; };
  }, [popup, userId]);

  useEffect(() => {
    if (!shown || leaving) return;
    const t = window.setTimeout(close, shown.seconds * 1000);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", esc);
    return () => { window.clearTimeout(t); document.removeEventListener("keydown", esc); };
  }, [shown, leaving, close]);

  if (!shown || !host) return null;
  return createPortal(
    <div className={`pp-scrim ${leaving ? "is-leaving" : ""}`} onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="pp-card" role="dialog" aria-label={shown.title || "নোটিশ"}>
        <button type="button" className="pp-x" aria-label="বন্ধ করো" onClick={close} data-autofocus><X size={18} aria-hidden="true" /></button>
        <img src={bannerUrl(shown.desktopPath)} alt={shown.title} draggable={false} />
        {shown.title || shown.description ? (
          <div className="pp-body">
            {shown.title ? <b>{shown.title}</b> : null}
            {shown.description ? <p>{shown.description}</p> : null}
          </div>
        ) : null}
        <i className="pp-bar" style={{ animationDuration: `${shown.seconds}s` }} aria-hidden="true" />
      </div>
    </div>,
    host,
  );
}
