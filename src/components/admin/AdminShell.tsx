import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Banknote, Bell, Bot, ClipboardList, Database, Headset, LayoutDashboard, Layers, Library, LogOut, BookOpen, Menu, ShieldCheck, Users, WalletCards, X, Megaphone, GraduationCap } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ADMIN_SECTIONS } from "@/lib/admin";
import { adminLogout } from "@/lib/admin.functions";

const ICONS = { users: Users, layers: Layers, library: Library, book: BookOpen, database: Database, clipboard: ClipboardList, bot: Bot, wallet: WalletCards, banknote: Banknote, bell: Bell, headset: Headset, megaphone: Megaphone, graduation: GraduationCap } as const;

/** Top bar (menu button + site icon) with an animated menu popup, shared by every admin page. */
export function AdminShell({ username, children }: { username: string; children: ReactNode }) {
  const navigate = useNavigate();
  const logout = useServerFn(adminLogout);
  const path = useRouterState({ select: (state) => state.location.pathname }).replace(/\/+$/, "");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) button.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>("a,button")].filter((el) => !el.hasAttribute("disabled"));
      if (!items.length) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", keys);
    const focus = window.setTimeout(() => panel.current?.querySelector<HTMLElement>("a")?.focus(), 60);
    return () => { document.removeEventListener("keydown", keys); window.clearTimeout(focus); };
  }, [open, close]);

  const go = (to: string) => {
    close(false);
    void navigate({ to: to as "/admin" });
  };

  const signOut = async () => {
    setBusy(true);
    try { await logout(); } finally { await navigate({ to: "/admin/login", replace: true }); }
  };

  return (
    <div className="adm adm-home">
      <header className="adm-bar">
        <button ref={button} type="button" className={`adm-menu ${open ? "is-open" : ""}`} aria-label="মেনু" aria-expanded={open} aria-controls="adm-panel" onClick={() => setOpen((value) => !value)}>
          <span className="adm-menu-ic" aria-hidden="true"><i /><i /><i /></span>
        </button>
        <div className="adm-brand"><BrandMark /><b>প্রস্তুতি</b><em>অ্যাডমিন</em></div>
        <span className="adm-who"><ShieldCheck size={16} aria-hidden="true" />{username}</span>
        <button type="button" className="adm-out" onClick={signOut} disabled={busy}><LogOut size={17} aria-hidden="true" /><span>লগ আউট</span></button>
      </header>

      <div className={`adm-pop ${open ? "is-open" : ""}`} aria-hidden={!open}>
        <button type="button" className="adm-scrim" tabIndex={-1} aria-label="মেনু বন্ধ করো" onClick={() => close()} />
        <nav ref={panel} id="adm-panel" className="adm-panel" aria-label="অ্যাডমিন মেনু" inert={!open}>
          <div className="adm-panel-head">
            <span><Menu size={16} aria-hidden="true" />মেনু</span>
            <button type="button" className="adm-panel-x" aria-label="বন্ধ করো" onClick={() => close()}><X size={18} aria-hidden="true" /></button>
          </div>
          <ul>
            <li style={{ ["--i" as string]: 0 }}>
              <a href="/admin" className={path === "/admin" ? "is-here" : ""} aria-current={path === "/admin" ? "page" : undefined} onClick={(event) => { event.preventDefault(); go("/admin"); }}>
                <span className="adm-ic"><LayoutDashboard size={19} aria-hidden="true" /></span>
                <span className="adm-tx"><b>Overview</b><small>ড্যাশবোর্ড</small></span>
              </a>
            </li>
            {ADMIN_SECTIONS.map((section, index) => {
              const Icon = ICONS[section.icon];
              const here = path === `/admin/${section.slug}`;
              return (
                <li key={section.slug} style={{ ["--i" as string]: index + 1 }}>
                  <a href={`/admin/${section.slug}`} className={here ? "is-here" : ""} aria-current={here ? "page" : undefined} onClick={(event) => { event.preventDefault(); go(`/admin/${section.slug}`); }}>
                    <span className="adm-ic"><Icon size={19} aria-hidden="true" /></span>
                    <span className="adm-tx"><b>{section.label}</b><small>{section.bn}</small></span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      {children}
    </div>
  );
}
