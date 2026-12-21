import answerSheetsIcon from "@/assets/nav/answer-sheets.png";
import challengeIcon from "@/assets/nav/challenge.png";
import communityIcon from "@/assets/nav/community.png";
import dailyTaskIcon from "@/assets/nav/daily-task.png";
import dashboardIcon from "@/assets/nav/dashboard.png";
import examHistoryIcon from "@/assets/nav/exam-history.png";
import performanceIcon from "@/assets/nav/performance.png";
import leaderboardIcon from "@/assets/nav/leaderboard.png";
import oneshotIcon from "@/assets/nav/oneshot.png";
import profileIcon from "@/assets/nav/profile.png";
import referralIcon from "@/assets/nav/referral.png";
import resourcesIcon from "@/assets/nav/resources.png";
import resultsIcon from "@/assets/nav/results.png";
import startExamIcon from "@/assets/nav/start-exam.png";
import subjectsIcon from "@/assets/nav/subjects.png";
import subscriptionIcon from "@/assets/nav/subscription.png";
import type { SectionSlug } from "@/lib/dashboard-nav";
import { Award, BookMarked, CalendarCheck, Trophy, BookOpen, ClipboardCheck, Crown, FileText, Gift, History, LayoutDashboard, Library, PlayCircle, Swords, TrendingUp, UserRound, Users, type LucideIcon } from "lucide-react";

/** Owner-supplied artwork, background removed (transparent PNG in src/assets/nav), one per menu entry. */
export const SECTION_ICONS: Record<SectionSlug, string> = {
  leaderboard: leaderboardIcon,
  "daily-task": dailyTaskIcon,
  community: communityIcon,
  challenge: challengeIcon,
  subjects: subjectsIcon,
  "start-exam": startExamIcon,
  "exam-history": examHistoryIcon,
  results: resultsIcon,
  "answer-sheets": answerSheetsIcon,
  performance: performanceIcon,
  resources: resourcesIcon,
  oneshot: oneshotIcon,
  referral: referralIcon,
  subscription: subscriptionIcon,
};

export const DASHBOARD_ICON = dashboardIcon;
export const PROFILE_ICON = profileIcon;

/** Icons used in place of the artwork when it cannot be loaded. */
export const SECTION_FALLBACKS: Record<SectionSlug, LucideIcon> = {
  leaderboard: Trophy,
  "daily-task": CalendarCheck,
  community: Users,
  challenge: Swords,
  subjects: BookOpen,
  "start-exam": PlayCircle,
  "exam-history": History,
  results: Award,
  "answer-sheets": ClipboardCheck,
  performance: TrendingUp,
  resources: Library,
  oneshot: BookMarked,
  referral: Gift,
  subscription: Crown,
};
export const DASHBOARD_FALLBACK = LayoutDashboard;
export const PROFILE_FALLBACK = UserRound;
export const DOC_FALLBACK = FileText;
