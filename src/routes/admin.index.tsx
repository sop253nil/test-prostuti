import { createFileRoute, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Activity, Crown, GraduationCap, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { adminSession, adminStats } from "@/lib/admin.functions";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "অ্যাডমিন প্যানেল — প্রস্তুতি" }, { name: "robots", content: "noindex, nofollow" }] }),
  beforeLoad: async () => {
    const session = await adminSession();
    if (!session.signedIn) throw redirect({ to: "/admin/login" });
    return { username: session.username ?? "admin" };
  },
  component: AdminOverview,
});

/** Counts up to `value` once it is known; shows the final number straight away when motion is reduced. */
function useCount(value: number | undefined) {
  const [shown, setShown] = useState(0);
  const frame = useRef(0);
  useEffect(() => {
    if (value === undefined) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || value === 0) { setShown(value); return; }
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1100);
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [value]);
  return shown;
}

const bn = (n: number) => n.toLocaleString("bn-BD");

function AdminOverview() {
  const { username } = Route.useRouteContext();
  const load = useServerFn(adminStats);
  const stats = useQuery({ queryKey: ["admin-stats"], queryFn: () => load(), refetchInterval: 60000 });
  const data = stats.data?.ok ? stats.data : undefined;
  const total = useCount(data?.total);
  const active = useCount(data?.active);
  const paid = useCount(data?.paid);
  const free = useCount(data?.free);
  const paidPercent = data && data.total > 0 ? Math.round((data.paid / data.total) * 100) : 0;
  const percent = data && data.total > 0 ? Math.round((data.active / data.total) * 100) : 0;
  const failed = stats.isError || (stats.data && !stats.data.ok);

  return (
    <AdminShell username={username}>
      <section className="adm-welcome">
        <h1>স্বাগতম, {username}</h1>
        <p>প্রস্তুতির এক নজরের হিসাব। মেনু থেকে বাকি অংশে যাও।</p>
      </section>
      <ul className="adm-stats" aria-busy={stats.isPending}>
        <li style={{ ["--i" as string]: 0 }}>
          <span className="adm-stat-ic"><GraduationCap size={26} aria-hidden="true" /></span>
          <small>Total Students</small>
          <strong aria-label={data ? String(data.total) : "লোড হচ্ছে"}>{data ? bn(total) : <i className="adm-skel" />}</strong>
          <em>নিবন্ধিত সব শিক্ষার্থী</em>
        </li>
        <li style={{ ["--i" as string]: 1 }} className="is-active">
          <span className="adm-stat-ic"><Activity size={26} aria-hidden="true" /></span>
          <small>Active Students</small>
          <strong aria-label={data ? String(data.active) : "লোড হচ্ছে"}>{data ? bn(active) : <i className="adm-skel" />}</strong>
          <em>{data ? `গত ${bn(data.windowDays)} দিনে পড়েছে বা পরীক্ষা দিয়েছে` : "পড়েছে বা পরীক্ষা দিয়েছে"}</em>
          {data ? (
            <div className="adm-meter" role="img" aria-label={`${percent} শতাংশ সক্রিয়`}>
              <i style={{ ["--p" as string]: percent / 100 }} />
              <b>{bn(percent)}%</b>
            </div>
          ) : null}
        </li>
        <li style={{ ["--i" as string]: 2 }} className="is-paid">
          <span className="adm-stat-ic"><Crown size={26} aria-hidden="true" /></span>
          <small>Paid Students</small>
          <strong aria-label={data ? String(data.paid) : "লোড হচ্ছে"}>{data ? bn(paid) : <i className="adm-skel" />}</strong>
          <em>সাবস্ক্রিপশন কিনেছে</em>
          {data ? (
            <div className="adm-meter" role="img" aria-label={`${paidPercent} শতাংশ পেইড`}>
              <i style={{ ["--p" as string]: paidPercent / 100 }} />
              <b>{bn(paidPercent)}%</b>
            </div>
          ) : null}
        </li>
        <li style={{ ["--i" as string]: 3 }} className="is-free">
          <span className="adm-stat-ic"><UserRound size={26} aria-hidden="true" /></span>
          <small>Free Students</small>
          <strong aria-label={data ? String(data.free) : "লোড হচ্ছে"}>{data ? bn(free) : <i className="adm-skel" />}</strong>
          <em>ফ্রি প্ল্যানে আছে (নতুন অ্যাকাউন্ট সবাই ফ্রি দিয়ে শুরু করে)</em>
        </li>
      </ul>
      {failed ? (
        <p className="adm-note" role="status">
          {stats.data && !stats.data.ok && stats.data.reason === "unauthorized"
            ? "সেশন শেষ হয়ে গেছে, আবার লগ ইন করো।"
            : "সংখ্যা এখন আনা যাচ্ছে না। সার্ভারে SUPABASE_SERVICE_ROLE_KEY বসানো আছে কিনা দেখো।"}
        </p>
      ) : null}
    </AdminShell>
  );
}
