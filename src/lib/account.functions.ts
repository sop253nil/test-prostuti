import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { checkPhoneSchema, linkSchema, passwordChangeSchema, personalSchema, profileSchema, registerSchema, unlinkSchema, type LinkResult, type PasswordChangeResult, type PersonalResult, type RegisterResult } from "./account";
import {
  changeStudentPassword,
  completeSocialProfile,
  createPhoneAccount,
  deleteStudentAccount,
  linkSocialAccount,
  ownerSignInToken,
  phoneExists,
  unlinkSocialAccount,
  updatePersonalInfo,
} from "./account.server";

/** Public: the sign-in page asks whether a mobile number already has an account. */
export const checkPhone = createServerFn({ method: "POST" })
  .inputValidator((input) => checkPhoneSchema.parse(input))
  .handler(async ({ data }) => ({ exists: await phoneExists(data.phone) }));

/** Public: creates an account for a new mobile number. */
export const registerAccount = createServerFn({ method: "POST" })
  .inputValidator((input) => registerSchema.parse(input))
  .handler(async ({ data }): Promise<RegisterResult> => createPhoneAccount(data));

/** Signed-in only: a new Google or Apple account finishes its profile (no password needed). */
export const completeProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => profileSchema.parse(input))
  .handler(async ({ data, context }) => completeSocialProfile(context.userId, data));

/** Signed-in only: binds the Google or Apple login behind `token` to the caller's account. */
export const linkAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => linkSchema.parse(input))
  .handler(async ({ data, context }): Promise<LinkResult> => linkSocialAccount(context.userId, data.provider, data.token));

/** Signed-in only: removes the caller's bound Google or Apple login. */
export const unlinkAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => unlinkSchema.parse(input))
  .handler(async ({ data, context }) => unlinkSocialAccount(context.userId, data.provider));

/** Signed-in only: when the caller is a bound login, a one-time sign-in token for its student. */
export const resolveLinkedAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => ownerSignInToken(context.userId));

/** Signed-in only: saves the caller's own name, level, institution, number and profile photo. */
export const savePersonalInfo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => personalSchema.parse(input))
  .handler(async ({ data, context }): Promise<PersonalResult> => updatePersonalInfo(context.userId, data));

/** Signed-in only: permanently deletes the caller's own account. */
export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => deleteStudentAccount(context.userId));

/** Signed-in only: changes the caller's own password after checking the current one. */
export const changePassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => passwordChangeSchema.parse(input))
  .handler(async ({ data, context }): Promise<PasswordChangeResult> => changeStudentPassword(context.userId, data.current, data.next));
