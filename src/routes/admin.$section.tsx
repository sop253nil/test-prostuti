import { createFileRoute, redirect } from "@tanstack/react-router";
import { Hammer } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { WithdrawalsPage } from "@/components/admin/WithdrawalsPage";
import { SupportAdminPage } from "@/components/admin/SupportPage";
import { BooksPage } from "@/components/admin/BooksPage";
import { CoursesPage } from "@/components/admin/CoursesPage";
import { ContentManagementPage } from "@/components/admin/BannersPage";
import { ContentPage } from "@/components/admin/ContentPage";
import { ExamSetupPage } from "@/components/admin/ExamSetupPage";
import { PlansPage } from "@/components/admin/PlansPage";
import { QuestionsPage } from "@/components/admin/QuestionsPage";
import { LevelsPage } from "@/components/admin/LevelsPage";
import { StudentsPage } from "@/components/admin/StudentsPage";
import { ADMIN_SECTIONS } from "@/lib/admin";
import { adminSession } from "@/lib/admin.functions";

export const Route = createFileRoute("/admin/$section")({
  head: () => ({ meta: [{ title: "অ্যাডমিন প্যানেল — প্রস্তুতি" }, { name: "robots", content: "noindex, nofollow" }] }),
  beforeLoad: async ({ params }) => {
    const session = await adminSession();
    if (!session.signedIn) throw redirect({ to: "/admin/login" });
    const section = ADMIN_SECTIONS.find((item) => item.slug === params.section);
    if (!section) throw redirect({ to: "/admin" });
    return { username: session.username ?? "admin", section };
  },
  component: AdminSection,
});

function AdminSection() {
  const { username, section } = Route.useRouteContext();
  return (
    <AdminShell username={username}>
      <section className="adm-welcome">
        <h1>{section.label}</h1>
        <p>{section.bn}</p>
      </section>
      {section.slug === "students" ? <StudentsPage /> : null}
      {section.slug === "levels" ? <LevelsPage /> : null}
      {section.slug === "questions" ? <QuestionsPage /> : null}
      {section.slug === "plans" ? <PlansPage /> : null}
      {section.slug === "exams" ? <ExamSetupPage /> : null}
      {section.slug === "withdrawals" ? <WithdrawalsPage /> : null}
      {section.slug === "support" ? <SupportAdminPage /> : null}
      {section.slug === "books" ? <BooksPage /> : null}
      {section.slug === "courses" ? <CoursesPage /> : null}
      {section.slug === "content" ? <ContentManagementPage /> : null}
      {section.slug === "materials" ? <ContentPage /> : null}
      {["students", "levels", "books", "questions", "plans", "exams", "materials", "content", "courses", "withdrawals", "support"].includes(section.slug) ? null : <div className="adm-soon">
        <span><Hammer size={26} aria-hidden="true" /></span>
        <b>এই অংশটি তৈরি হচ্ছে</b>
        <small>পরের ধাপে এখানে কাজ যুক্ত হবে।</small>
      </div>}
    </AdminShell>
  );
}
