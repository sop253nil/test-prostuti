import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { AdminCourses } from "./courses";
import type { AdminBanners, BannerUploadTicket } from "./banners";
import { adminLoginSchema, type AdminLoginResult, type AdminSession, type AdminStats, type AdminLevels, type AdminEdit, type AdminCreatives, type AdminResources, type ResourceUploadTicket, type AdminPlans, type AdminWithdrawals, type AdminSite, type AdminQuestions, type StudentDetail, type StudentList } from "./admin";
import { adminSessionStatus, adminSignIn, adminSignOut, adminLevelDelete, adminLevelList, adminLevelMove, adminLevelSave, adminLevelsSeed, adminCreativeDelete, adminResourceDelete, adminResourceList, adminResourceSave, adminResourceUploadTicket, adminCreativeList, adminCreativeSave, adminPlanDelete, adminPlanList, adminPlanMove, adminPlanSave, adminQuestionDelete, adminQuestionList, adminQuestionSave, adminStudentDetail, adminStudentList, adminStudentStats, adminSubjectDelete, adminSubjectSave, adminSubjectsAdd, adminWithdrawDecide, adminBannerDelete, adminCourseDelete, adminCourseList, adminCourseMove, adminCourseSave, adminBannerList, adminBannerSave, adminBannerUploadTicket, adminWithdrawList, adminSiteGet, adminSiteSave } from "./admin.server";

/** Public: is an admin signed in on this browser (and is the admin login set up at all)? */
export const adminSession = createServerFn({ method: "GET" }).handler(async (): Promise<AdminSession> => adminSessionStatus());

/** Public: checks the admin username and password against the server's secrets and starts a session cookie. */
export const adminLogin = createServerFn({ method: "POST" })
  .inputValidator((input) => adminLoginSchema.parse(input))
  .handler(async ({ data }): Promise<AdminLoginResult> => adminSignIn(data));

export const adminLogout = createServerFn({ method: "POST" }).handler(async () => {
  adminSignOut();
  return { ok: true as const };
});

/** Admin only: total and recently active students (read with the server-side service key). */
export const adminStats = createServerFn({ method: "GET" }).handler(async (): Promise<AdminStats> => adminStudentStats());

/** Admin only: every student account with its last-seen time. */
export const adminStudents = createServerFn({ method: "GET" }).handler(async (): Promise<StudentList> => adminStudentList());

/** Admin only: one student's study and exam records, for the performance popup. */
export const adminStudent = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: z.string().max(64) }).parse(input))
  .handler(async ({ data }): Promise<StudentDetail> => adminStudentDetail(data.id));

/* Levels and subjects (admin only; each call re-checks the admin session on the server). */
export const adminLevels = createServerFn({ method: "GET" }).handler(async (): Promise<AdminLevels> => adminLevelList());
export const adminSaveLevel = createServerFn({ method: "POST" }).inputValidator((input: unknown) => input).handler(async ({ data }): Promise<AdminEdit> => adminLevelSave(data));
export const adminRemoveLevel = createServerFn({ method: "POST" }).inputValidator((input) => z.object({ value: z.string().max(60) }).parse(input)).handler(async ({ data }): Promise<AdminEdit> => adminLevelDelete(data.value));
export const adminShiftLevel = createServerFn({ method: "POST" }).inputValidator((input) => z.object({ value: z.string().max(60), direction: z.enum(["up", "down"]) }).parse(input)).handler(async ({ data }): Promise<AdminEdit> => adminLevelMove(data.value, data.direction));
export const adminSaveSubject = createServerFn({ method: "POST" }).inputValidator((input: unknown) => input).handler(async ({ data }): Promise<AdminEdit> => adminSubjectSave(data));
export const adminAddSubjects = createServerFn({ method: "POST" }).inputValidator((input: unknown) => input).handler(async ({ data }): Promise<AdminEdit & { added?: number }> => adminSubjectsAdd(data));
export const adminRemoveSubject = createServerFn({ method: "POST" }).inputValidator((input) => z.object({ id: z.string().max(60) }).parse(input)).handler(async ({ data }): Promise<AdminEdit> => adminSubjectDelete(data.id));
export const adminSeedLevels = createServerFn({ method: "POST" }).handler(async (): Promise<AdminEdit> => adminLevelsSeed());

/* Question bank (admin only). */
export const adminQuestions = createServerFn({ method: "GET" }).handler(async (): Promise<AdminQuestions> => adminQuestionList());
export const adminSaveQuestion = createServerFn({ method: "POST" }).inputValidator((input: unknown) => input).handler(async ({ data }): Promise<AdminEdit> => adminQuestionSave(data));
export const adminRemoveQuestion = createServerFn({ method: "POST" }).inputValidator((input) => z.object({ id: z.string().max(60) }).parse(input)).handler(async ({ data }): Promise<AdminEdit> => adminQuestionDelete(data.id));

/* Plans management (admin only). */
export const adminPlans = createServerFn({ method: "GET" }).handler(async (): Promise<AdminPlans> => adminPlanList());
export const adminSavePlan = createServerFn({ method: "POST" }).inputValidator((input: unknown) => input).handler(async ({ data }): Promise<AdminEdit> => adminPlanSave(data));
export const adminRemovePlan = createServerFn({ method: "POST" }).inputValidator((input) => z.object({ id: z.string().max(60) }).parse(input)).handler(async ({ data }): Promise<AdminEdit> => adminPlanDelete(data.id));
export const adminShiftPlan = createServerFn({ method: "POST" }).inputValidator((input) => z.object({ id: z.string().max(60), direction: z.enum(["up", "down"]) }).parse(input)).handler(async ({ data }): Promise<AdminEdit> => adminPlanMove(data.id, data.direction));

/* Exam setup: creative questions (admin only). */
export const adminCreatives = createServerFn({ method: "GET" }).handler(async (): Promise<AdminCreatives> => adminCreativeList());
export const adminSaveCreative = createServerFn({ method: "POST" }).inputValidator((input: unknown) => input).handler(async ({ data }): Promise<AdminEdit> => adminCreativeSave(data));
export const adminRemoveCreative = createServerFn({ method: "POST" }).inputValidator((input) => z.object({ id: z.string().max(60) }).parse(input)).handler(async ({ data }): Promise<AdminEdit> => adminCreativeDelete(data.id));

/* Content management: learning resources (admin only). */
export const adminResources = createServerFn({ method: "GET" }).handler(async (): Promise<AdminResources> => adminResourceList());
export const adminResourceTicket = createServerFn({ method: "POST" }).inputValidator((input: unknown) => input).handler(async ({ data }): Promise<ResourceUploadTicket> => adminResourceUploadTicket(data));
export const adminSaveResource = createServerFn({ method: "POST" }).inputValidator((input: unknown) => input).handler(async ({ data }): Promise<AdminEdit> => adminResourceSave(data));
export const adminRemoveResource = createServerFn({ method: "POST" }).inputValidator((input) => z.object({ id: z.string().max(60) }).parse(input)).handler(async ({ data }): Promise<AdminEdit> => adminResourceDelete(data.id));

export const adminWithdrawals = createServerFn({ method: "GET" }).handler(async (): Promise<AdminWithdrawals> => adminWithdrawList());
export const adminDecideWithdrawal = createServerFn({ method: "POST" }).inputValidator((input: unknown) => input).handler(async ({ data }): Promise<AdminEdit> => adminWithdrawDecide(data));

export const adminSite = createServerFn({ method: "GET" }).handler(async (): Promise<AdminSite> => adminSiteGet());
export const adminSaveSite = createServerFn({ method: "POST" }).inputValidator((input: unknown) => input).handler(async ({ data }): Promise<AdminEdit> => adminSiteSave(data));

/* Student dashboard banners and popup (admin only). */
export const adminBanners = createServerFn({ method: "GET" }).handler(async (): Promise<AdminBanners> => adminBannerList());
export const adminBannerTicket = createServerFn({ method: "POST" }).inputValidator((input: unknown) => input).handler(async ({ data }): Promise<BannerUploadTicket> => adminBannerUploadTicket(data));
export const adminSaveBanner = createServerFn({ method: "POST" }).inputValidator((input: unknown) => input).handler(async ({ data }): Promise<AdminEdit> => adminBannerSave(data));
export const adminRemoveBanner = createServerFn({ method: "POST" }).inputValidator((input) => z.object({ id: z.string().max(60) }).parse(input)).handler(async ({ data }): Promise<AdminEdit> => adminBannerDelete(data.id));

/* Homepage courses (admin only). */
export const adminCourses = createServerFn({ method: "GET" }).handler(async (): Promise<AdminCourses> => adminCourseList());
export const adminSaveCourse = createServerFn({ method: "POST" }).inputValidator((input: unknown) => input).handler(async ({ data }): Promise<AdminEdit> => adminCourseSave(data));
export const adminMoveCourse = createServerFn({ method: "POST" }).inputValidator((input) => z.object({ id: z.string().max(60), dir: z.enum(["up", "down"]) }).parse(input)).handler(async ({ data }): Promise<AdminEdit> => adminCourseMove(data.id, data.dir));
export const adminRemoveCourse = createServerFn({ method: "POST" }).inputValidator((input) => z.object({ id: z.string().max(60) }).parse(input)).handler(async ({ data }): Promise<AdminEdit> => adminCourseDelete(data.id));
