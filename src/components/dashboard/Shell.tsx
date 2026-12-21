import { usePresence } from "@/lib/presence";
import { BrandMark } from "@/components/BrandMark";
import { useQuery } from "@tanstack/react-query";
import { Link, useRouteContext, useRouterState } from "@tanstack/react-router";
import { Bell, Flame, LogOut, Settings, Star } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ProfileAvatar } from "@/components/dashboard/ProfileAvatar";
import { profileQuery, summaryQuery } from "@/components/dashboard/data";
import { DASHBOARD_FALLBACK, DASHBOARD_ICON, PROFILE_FALLBACK, PROFILE_ICON, SECTION_FALLBACKS, SECTION_ICONS } from "@/components/dashboard/nav-icons";
import { ArtImage } from "@/components/ArtImage";
import type { LucideIcon } from "lucide-react";
import { useSignOut } from "@/components/dashboard/useSignOut";
import { applyStoredTheme, isDarkTheme, THEME_EVENT, toggleTheme } from "@/components/prostuti/theme";
import { useProfilePhoto } from "@/components/dashboard/useProfilePhoto";
import { levelLabel } from "@/lib/account";
import { useLevels } from "@/lib/levels.query";
import { findMorePage, findSection, PROFILE_SECTION, SECTIONS } from "@/lib/dashboard-nav";
import { applyTextSize } from "@/lib/prefs";
import { bn, buildStats, dayKey } from "@/lib/study";

/** The phone's bottom bar: the home page plus these pages, icons only. */
const TABS = [
  { slug: "start-exam", label: "পরীক্ষা শুরু", icon: SECTION_ICONS["start-exam"], fallback: SECTION_FALLBACKS["start-exam"] },
  { slug: "answer-sheets", label: "উত্তরপত্র", icon: SECTION_ICONS["answer-sheets"], fallback: SECTION_FALLBACKS["answer-sheets"] },
  { slug: PROFILE_SECTION.slug, label: PROFILE_SECTION.label, icon: PROFILE_ICON, fallback: PROFILE_FALLBACK },
] as const;

const NavIcon = ({ src, fallback }: { src: string; fallback: LucideIcon }) => (
  <ArtImage className="db-nav-icon" src={src} size={30} fallback={fallback} loading="lazy" decoding="async" fetchPriority="low" />
);

export function DashboardShell({ children }: { children: ReactNode }) {
  const signOut = useSignOut();
  const { user } = useRouteContext({ from: "/_authenticated" });
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { data: profile } = useQuery(profileQuery(user.id));
  const { data: summary } = useQuery(summaryQuery(user.id));
  usePresence(user.id);
  const [dark, setDark] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const shell = useRef<HTMLDivElement>(null);
  const notifications = useRef<HTMLDivElement>(null);
  useEffect(() => {
    applyStoredTheme();
    applyTextSize();
    setDark(isDarkTheme());
    // The settings page can change the theme too.
    const onTheme = () => setDark(isDarkTheme());
    window.addEventListener(THEME_EVENT, onTheme);
    // Decorative motion stops while the tab is in the background.
    const onVisibility = () => shell.current?.classList.toggle("page-hidden", document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener(THEME_EVENT, onTheme);
    };
  }, []);
  useEffect(() => {
    if (!notificationsOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!notifications.current?.contains(event.target as Node)) setNotificationsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setNotificationsOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [notificationsOpen]);

  const meta = user.user_metadata as Record<string, unknown>;
  const fallback = typeof meta["full_name"] === "string" ? meta["full_name"] : "";
  const name = profile?.full_name || fallback || "শিক্ষার্থী";
  useLevels();
  const level = levelLabel(profile?.level);
  const streak = buildStats(summary?.days ?? [], dayKey(new Date())).streak;
  const slug = pathname.startsWith("/dashboard/") ? pathname.slice("/dashboard/".length) : "";
  const section = slug.startsWith("more/") ? findMorePage(slug.slice("more/".length)) : findSection(slug);
  const currentTitle = pathname === "/dashboard" ? "ড্যাশবোর্ড" : (section?.label ?? "ড্যাশবোর্ড");
  const photoUrl = useProfilePhoto(user.id);
  const themeButton = (
    <button type="button" className="tg" aria-label="থিম বদলাও" aria-pressed={dark} onClick={() => setDark(toggleTheme() === "dark")}>
      <svg className="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
      <svg className="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
    </button>
  );

  // Position of the water drop in the bottom bar; -1 hides it on pages the bar does not list.
  const tabIndex = TABS.findIndex((tab) => tab.slug === slug);
  const activeTab = pathname === "/dashboard" ? 0 : tabIndex < 0 ? -1 : tabIndex + 1;

  return (
    <div className="db db-shell" ref={shell}>
      <div className="db-bg" aria-hidden="true">
        <i /><i /><i />
        <svg viewBox="0 0 800 400" fill="none" preserveAspectRatio="none">
          <path d="M0 300C160 220 260 380 420 300S680 180 800 260" />
          <path d="M0 340C180 260 280 410 440 330S690 220 800 300" />
          <path d="M0 380C200 300 300 440 460 360S700 260 800 340" />
        </svg>
      </div>
      <aside className="db-side">
        <div className="db-brand">
          <div className="db-brand-link">
            <BrandMark />
            <span>
              <b>প্রস্তুতি</b>
              <small>শিখো বুঝে, এগিয়ে যাও</small>
            </span>
          </div>
        </div>
        <div className="db-nav" role="navigation" aria-label="ড্যাশবোর্ড মেনু">
          <Link to="/dashboard" activeOptions={{ exact: true }}>
            <NavIcon src={DASHBOARD_ICON} fallback={DASHBOARD_FALLBACK} />
            ড্যাশবোর্ড
          </Link>
          {SECTIONS.map((section) => {
            return (
              <Link key={section.slug} to="/dashboard/$section" params={{ section: section.slug }}>
                <NavIcon src={SECTION_ICONS[section.slug]} fallback={SECTION_FALLBACKS[section.slug]} />
                {section.label}
              </Link>
            );
          })}
        </div>
        <div className="db-side-foot">
          <div className="db-profile-card">
            <ProfileAvatar photoUrl={photoUrl} />
            <Link to="/dashboard/$section" params={{ section: "profile" }} className="db-profile-copy">
              <b>{name}</b>
              <small>{level || "তোমার প্রোফাইল"}</small>
            </Link>
            <Link
              to="/dashboard/$section"
              params={{ section: "more" }}
              className="db-profile-settings"
              aria-label="আরও দেখুন — সেটিংস"
              title="আরও দেখুন"
            >
              <Settings size={18} aria-hidden="true" />
            </Link>
          </div>
          <button type="button" className="db-logout" onClick={signOut}>
            <LogOut size={20} aria-hidden="true" />
            লগ আউট
          </button>
        </div>
      </aside>
      <div className="db-body">
        <div className="db-top">
          <div className="db-top-logo" aria-hidden="true">
            <BrandMark />
          </div>
          <span className="db-top-title">{currentTitle}</span>
          <div className="db-actions">
            <Link to="/dashboard" className="db-action db-streak" aria-label={`টানা পড়া ${bn(streak)} দিন`} title="টানা পড়ার দিন">
              <Flame size={19} aria-hidden="true" />
              <span>{bn(streak)}</span>
            </Link>
            <Link
              to="/dashboard/$section"
              params={{ section: "performance" }}
              className="db-action db-points"
              aria-label="০ পয়েন্ট"
              title="তোমার পয়েন্ট"
            >
              <Star size={18} fill="currentColor" aria-hidden="true" />
              <span>০<small> পয়েন্ট</small></span>
            </Link>
            <div className="db-notification-wrap" ref={notifications}>
              <button
                type="button"
                className="db-action db-notification"
                aria-label="নোটিফিকেশন, ০টি নতুন"
                aria-expanded={notificationsOpen}
                aria-controls="db-notifications-panel"
                onClick={() => setNotificationsOpen((current) => !current)}
              >
                <Bell size={18} aria-hidden="true" />
                <span>০</span>
              </button>
              {notificationsOpen && (
                <div className="db-notification-panel" id="db-notifications-panel" role="region" aria-label="নোটিফিকেশন">
                  <strong>নোটিফিকেশন</strong>
                  <div className="db-notification-empty">
                    <Bell size={24} aria-hidden="true" />
                    <p>এখনো কোনো নোটিফিকেশন নেই</p>
                    <small>নতুন আপডেট এলে এখানে দেখা যাবে।</small>
                  </div>
                </div>
              )}
            </div>
            {themeButton}
          </div>
        </div>
        <div className="db-main" role="main">
          {children}
        </div>
        <div className="db-tabs" role="navigation" aria-label="নিচের মেনু" data-active={activeTab >= 0} style={{ "--tab": Math.max(0, activeTab) } as CSSProperties}>
          <span className="db-tab-drop" aria-hidden="true"><i key={activeTab} /></span>
          <Link to="/dashboard" activeOptions={{ exact: true }} aria-label="ড্যাশবোর্ড">
            <ArtImage src={DASHBOARD_ICON} size={34} fallback={DASHBOARD_FALLBACK} decoding="async" />
          </Link>
          {TABS.map((tab) => (
            <Link key={tab.slug} to="/dashboard/$section" params={{ section: tab.slug }} aria-label={tab.label}>
              <ArtImage src={tab.icon} size={34} fallback={tab.fallback} decoding="async" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
