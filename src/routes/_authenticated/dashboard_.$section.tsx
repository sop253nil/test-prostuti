import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight, ChevronRight, Flame, LayoutGrid, LogOut, Wallet, Zap } from "lucide-react";
import { ExamBadge } from "@/components/dashboard/ExamBadge";
import { MorePage } from "@/components/dashboard/MorePage";
import { AnswerSheetsPage } from "@/components/answers/AnswerSheetsPage";
import { ResultsPage } from "@/components/results/ResultsPage";
import { ExamHistory } from "@/components/exam/ExamHistory";
import { SubscriptionPage } from "@/components/subscription/SubscriptionPage";
import { PerformancePage } from "@/components/performance/PerformancePage";
import { CommunityPage } from "@/components/community/CommunityPage";
import { LeaderboardPage } from "@/components/leaderboard/LeaderboardPage";
import { DailyTaskPage } from "@/components/daily/DailyTaskPage";
import { ChallengeRoomPage } from "@/components/challenge/ChallengeRoomPage";
import { ReferralPage } from "@/components/referral/ReferralPage";
import { ResourcesPage } from "@/components/resources/ResourcesPage";
import { SubjectsPage } from "@/components/books/SubjectsPage";
import { StartExamPage } from "@/components/dashboard/StartExamPage";
import { ProfileAvatar } from "@/components/dashboard/ProfileAvatar";
import { profileQuery, summaryQuery } from "@/components/dashboard/data";
import { SECTION_FALLBACKS, SECTION_ICONS } from "@/components/dashboard/nav-icons";
import { ArtImage } from "@/components/ArtImage";
import { useProfilePhoto } from "@/components/dashboard/useProfilePhoto";
import { useSignOut } from "@/components/dashboard/useSignOut";
import { BalancePage } from "@/components/wallet/BalancePage";
import { walletQuery } from "@/lib/wallet";
import { BALANCE_SECTION, findSection, MORE_SECTION, SECTIONS } from "@/lib/dashboard-nav";
import { bn, buildStats, dayKey } from "@/lib/study";

/** Pages the phone's bottom bar already lists; the profile page links to the rest. */
const IN_BOTTOM_BAR: string[] = ["start-exam", "answer-sheets"];

export const Route = createFileRoute("/_authenticated/dashboard_/$section")({
  beforeLoad: ({ params }) => {
    if (!findSection(params.section)) throw notFound();
  },
  head: ({ params }) => ({
    meta: [
      { title: `${findSection(params.section)?.label ?? "ড্যাশবোর্ড"} — প্রস্তুতি` },
      { name: "description", content: "প্রস্তুতি — তোমার পড়াশোনা ও অ্যাকাউন্টের সব অপশন এক জায়গায়।" },
      { property: "og:title", content: `${findSection(params.section)?.label ?? "ড্যাশবোর্ড"} — প্রস্তুতি` },
      { property: "og:description", content: "তোমার পড়াশোনা ও অ্যাকাউন্টের সব অপশন এক জায়গায়।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SectionPage,
});

function SectionPage() {
  const { section: slug } = Route.useParams();
  const section = findSection(slug);
  if (!section) return null;
  if (section.slug === "profile") return <Profile />;
  if (section.slug === "balance") return <Balance />;
  if (section.slug === "more") return <MorePage />;
  if (section.slug === "subjects") return <Subjects />;
  if (section.slug === "leaderboard") return <Leaderboard />;
  if (section.slug === "community") return <Community />;
  if (section.slug === "resources") return <Resources kind="bullet" />;
  if (section.slug === "oneshot") return <Resources kind="oneshot" />;
  if (section.slug === "referral") return <Referral />;
  if (section.slug === "daily-task") return <DailyTask />;
  if (section.slug === "challenge") return <Challenge />;
  if (section.slug === "performance") return <Performance />;
  if (section.slug === "subscription") return <Subscription />;
  if (section.slug === "exam-history") return <History />;
  if (section.slug === "results") return <Results />;
  if (section.slug === "answer-sheets") return <AnswerSheets />;
  if (section.slug === "start-exam") return <StartExam label={section.label} note={section.note} />;

  return null;
}

function DailyTask() {
  const { user } = Route.useRouteContext();
  return <DailyTaskPage userId={user.id} />;
}

function Challenge() {
  const { user } = Route.useRouteContext();
  const meta = user.user_metadata as Record<string, unknown>;
  const name = typeof meta["full_name"] === "string" ? meta["full_name"] : "";
  return <ChallengeRoomPage userId={user.id} fallbackName={name} />;
}

function Leaderboard() {
  const { user } = Route.useRouteContext();
  const meta = user.user_metadata as Record<string, unknown>;
  const name = typeof meta["full_name"] === "string" ? meta["full_name"] : "";
  return <LeaderboardPage userId={user.id} fallbackName={name} />;
}

function Referral() {
  const { user } = Route.useRouteContext();
  return <ReferralPage userId={user.id} />;
}

function Resources({ kind }: { kind: "oneshot" | "bullet" }) {
  const { user } = Route.useRouteContext();
  return <ResourcesPage userId={user.id} kind={kind} />;
}

function Balance() {
  const { user } = Route.useRouteContext();
  const meta = user.user_metadata as Record<string, unknown>;
  const name = typeof meta["full_name"] === "string" ? meta["full_name"] : "";
  return <BalancePage userId={user.id} fallbackName={name} />;
}

function Community() {
  const { user } = Route.useRouteContext();
  const meta = user.user_metadata as Record<string, unknown>;
  const name = typeof meta["full_name"] === "string" ? meta["full_name"] : "";
  return <CommunityPage userId={user.id} fallbackName={name} />;
}

function Subscription() {
  const { user } = Route.useRouteContext();
  return <SubscriptionPage userId={user.id} />;
}

function Performance() {
  const { user } = Route.useRouteContext();
  return <PerformancePage userId={user.id} />;
}

function Results() {
  const { user } = Route.useRouteContext();
  return <ResultsPage userId={user.id} />;
}

function AnswerSheets() {
  const { user } = Route.useRouteContext();
  return <AnswerSheetsPage userId={user.id} />;
}

function History() {
  const { user } = Route.useRouteContext();
  return <ExamHistory userId={user.id} />;
}

function Subjects() {
  const { user } = Route.useRouteContext();
  const meta = user.user_metadata as Record<string, unknown>;
  const name = typeof meta["full_name"] === "string" ? meta["full_name"] : "";
  return <SubjectsPage userId={user.id} fallbackName={name} />;
}

function StartExam({ label, note }: { label: string; note: string }) {
  const { user } = Route.useRouteContext();
  return <StartExamPage userId={user.id} label={label} note={note} />;
}

function Profile() {
  const { user } = Route.useRouteContext();
  const signOut = useSignOut();
  const { data: profile, isPending } = useQuery(profileQuery(user.id));
  const photoUrl = useProfilePhoto(user.id);
  const { data: summary } = useQuery(summaryQuery(user.id));
  const { data: wallet } = useQuery(walletQuery(user.id));
  const streak = buildStats(summary?.days ?? [], dayKey(new Date())).streak;
  const meta = user.user_metadata as Record<string, unknown>;
  const fallback = typeof meta["full_name"] === "string" ? meta["full_name"] : "";
  const name = profile?.full_name || fallback || "শিক্ষার্থী";
  // Google and Apple accounts have no mobile number, so their email stands in for it.
  const contact = profile?.phone ?? (isPending ? "" : user.email);

  return (
    <>
      <section className="db-panel db-profile" aria-busy={isPending}>
        <ExamBadge userId={user.id} />
        <ProfileAvatar photoUrl={photoUrl} />
        <h1>{name}</h1>
        {contact && <p className="db-profile-contact">{contact}</p>}
        <dl className="db-pstats" aria-label="তোমার অ্যাকাউন্টের সারাংশ">
          <div className="is-wallet"><dt><Link to="/dashboard/$section" params={{ section: BALANCE_SECTION.slug }} className="db-wallet-link" aria-label="অ্যাকাউন্ট ব্যালেন্স দেখো ও উইথড্র করো"><span><Wallet size={19} aria-hidden="true" /></span>অ্যাকাউন্ট ব্যালেন্স</Link></dt><dd><small>৳</small>{bn(wallet ?? 0)}</dd></div>
          <div className="is-streak"><dt><span><Flame size={19} aria-hidden="true" /></span>স্ট্রিক</dt><dd>{bn(streak)}<small>দিন</small></dd></div>
          <div className="is-exp"><dt><span><Zap size={19} aria-hidden="true" /></span>এক্সপি</dt><dd>{bn(0)}<small>XP</small></dd></div>
        </dl>
      </section>
      <Link to="/dashboard/$section" params={{ section: MORE_SECTION.slug }} className="db-more-btn">
        <LayoutGrid size={20} aria-hidden="true" />
        {MORE_SECTION.label}
        <ArrowRight size={19} aria-hidden="true" />
      </Link>
      <div className="db-panel db-more" role="navigation" aria-label="আরও অপশন">
        {SECTIONS.filter((section) => !IN_BOTTOM_BAR.includes(section.slug)).map((section) => (
          <Link key={section.slug} to="/dashboard/$section" params={{ section: section.slug }}>
            <ArtImage src={SECTION_ICONS[section.slug]} size={30} fallback={SECTION_FALLBACKS[section.slug]} loading="lazy" decoding="async" fetchPriority="low" />
            {section.label}
            <ChevronRight size={18} aria-hidden="true" />
          </Link>
        ))}
      </div>
      <button type="button" className="db-panel db-signout" onClick={signOut}>
        <LogOut size={20} aria-hidden="true" />
        লগ আউট
      </button>
    </>
  );
}
