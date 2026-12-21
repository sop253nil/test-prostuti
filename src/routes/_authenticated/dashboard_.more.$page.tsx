import { createFileRoute, notFound } from "@tanstack/react-router";
import { DocPage } from "@/components/dashboard/more/DocPage";
import { PersonalPage } from "@/components/dashboard/more/PersonalPage";
import { SettingsPage } from "@/components/dashboard/more/SettingsPage";
import { SupportPage } from "@/components/dashboard/more/SupportPage";
import { findMorePage } from "@/lib/dashboard-nav";

export const Route = createFileRoute("/_authenticated/dashboard_/more/$page")({
  beforeLoad: ({ params }) => {
    if (!findMorePage(params.page)) throw notFound();
  },
  head: ({ params }) => {
    const title = `${findMorePage(params.page)?.label ?? "আরও দেখুন"} — প্রস্তুতি`;
    const description = "প্রস্তুতি — তোমার ব্যক্তিগত তথ্য, অ্যাপ সেটিংস, সাপোর্ট ও নীতিমালা।";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: MoreSubPage,
});

function MoreSubPage() {
  const { page: slug } = Route.useParams();
  const { user } = Route.useRouteContext();
  const page = findMorePage(slug);
  if (!page) return null;
  if (page.slug === "personal") return <PersonalPage user={user} />;
  if (page.slug === "settings") return <SettingsPage user={user} />;
  if (page.slug === "support") return <SupportPage />;
  return <DocPage key={page.slug} doc={page.slug} title={page.label} />;
}
