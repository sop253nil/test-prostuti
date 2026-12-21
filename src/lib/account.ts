import { z } from "zod";

/** The core levels built into the app: the list used until (or unless) the levels table can be read. */
export const LEVELS = [
  { value: "class_6", label: "ষষ্ঠ শ্রেণি" },
  { value: "class_7", label: "সপ্তম শ্রেণি" },
  { value: "class_8", label: "অষ্টম শ্রেণি" },
  { value: "class_9", label: "নবম শ্রেণি" },
  { value: "class_10", label: "দশম শ্রেণি" },
  { value: "ssc", label: "SSC" },
  { value: "hsc", label: "HSC" },
] as const;

/** Levels are managed in the admin panel, so a level is any short code from the levels table. */
export type LevelValue = string;
export const LEVEL_CODE = /^[a-z0-9_]{2,40}$/;

/** Labels of levels loaded from the database; filled in by the levels query. */
const known = new Map<string, string>();
export const rememberLevels = (levels: readonly { value: string; label: string }[]) => {
  for (const level of levels) known.set(level.value, level.label);
};

export const levelLabel = (value: string | null | undefined) =>
  (value ? known.get(value) : undefined) ?? LEVELS.find((level) => level.value === value)?.label ?? null;

export const MIN_PASSWORD = 6;
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Returns the 11-digit Bangladeshi mobile number (01XXXXXXXXX), or null when it is not one. */
export function normalizePhone(input: string): string | null {
  let digits = input
    .replace(/[০-৯]/g, (char) => String(BN_DIGITS.indexOf(char)))
    .replace(/[\s-]/g, "");
  if (digits.startsWith("+88")) digits = digits.slice(3);
  else if (digits.startsWith("88") && digits.length === 13) digits = digits.slice(2);
  return /^01[3-9]\d{8}$/.test(digits) ? digits : null;
}

/** Accounts sign in with a mobile number; the auth system needs an email-shaped identifier. */
export const phoneToEmail = (phone: string) => `${phone}@phone.prostuti.invalid`;

const phoneSchema = z
  .string()
  .max(20)
  .transform((value, ctx) => {
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "Invalid mobile number" });
      return z.NEVER;
    }
    return phone;
  });

export const checkPhoneSchema = z.object({ phone: phoneSchema });

/** PRO plus six letters or digits. */
export const REFERRAL_CODE = /^PRO[A-Z0-9]{6}$/;

export const registerSchema = z.object({
  phone: phoneSchema,
  name: z.string().trim().min(2).max(80),
  level: z.string().regex(LEVEL_CODE),
  institution: z.string().trim().min(2).max(120),
  password: z.string().min(MIN_PASSWORD).max(72),
  /** Optional: the code of the student who invited this one (see referralCode). */
  referralCode: z.string().trim().toUpperCase().regex(REFERRAL_CODE).optional(),
});

/** Google and Apple accounts have no password of their own: the popup asks only for these three. */
export const profileSchema = registerSchema.pick({ name: true, level: true, institution: true });
export type ProfileInput = z.infer<typeof profileSchema>;

/** A new Google or Apple account has a profile row but no level or institution yet. */
export const isProfileComplete = (
  profile: { level: string | null; institution: string | null } | null | undefined,
) => Boolean(profile?.level && profile.institution);

export type RegisterInput = z.infer<typeof registerSchema>;
export type RegisterResult = { ok: true } | { ok: false; reason: "exists" | "weak" | "failed" };

/** Sign-in providers a student can bind to an account they already have. */
export const LINK_PROVIDERS = ["google", "apple"] as const;
export type LinkProvider = (typeof LINK_PROVIDERS)[number];
export const PROVIDER_NAME: Record<LinkProvider, string> = { google: "Google", apple: "Apple" };

export const linkSchema = z.object({ provider: z.enum(LINK_PROVIDERS), token: z.string().min(20).max(8192) });
export const unlinkSchema = z.object({ provider: z.enum(LINK_PROVIDERS) });

export type LinkBlock = "provider" | "own" | "account" | "taken";
export type LinkResult = { ok: true } | { ok: false; reason: LinkBlock | "failed" };

/** Why a Google or Apple login cannot be bound to a student's account, or null when it can. */
export function linkBlocker(check: {
  provider: LinkProvider;
  /** The provider the picked login really signed in with. */
  loginProvider: string | null;
  /** The student already signs in with, or has bound, this provider. */
  ownerHasProvider: boolean;
  /** The picked login is a full student account of its own. */
  loginHasAccount: boolean;
  /** The picked login is bound to somebody else. */
  loginLinkedElsewhere: boolean;
}): LinkBlock | null {
  if (check.loginProvider !== check.provider) return "provider";
  if (check.ownerHasProvider) return "own";
  if (check.loginHasAccount) return "account";
  if (check.loginLinkedElsewhere) return "taken";
  return null;
}

/** A profile photo travels as a small JPEG data URL; the server stores it privately. */
export const PHOTO_PREFIX = "data:image/jpeg;base64,";

/** What a student can change on the personal information page. */
export const personalSchema = z.object({
  name: z.string().trim().min(2).max(80),
  level: z.string().regex(LEVEL_CODE),
  institution: z.string().trim().min(2).max(120),
  /** Null for Google and Apple accounts, which have no mobile number. */
  phone: phoneSchema.nullable(),
  photo: z.union([z.literal("keep"), z.literal("remove"), z.string().startsWith(PHOTO_PREFIX).max(300_000)]),
});
export type PersonalInput = z.infer<typeof personalSchema>;
export type PersonalResult = { ok: true; phoneChanged: boolean } | { ok: false; reason: "exists" | "failed" };

/** How much of the profile is filled in: photo, name, level, institution and, for phone accounts, the number. */
export function profileCompleteness(
  values: { photo: boolean; name: string; level: string; institution: string; phone: string },
  hasPhone: boolean,
) {
  const parts = [values.photo, values.name.trim(), values.level, values.institution.trim()];
  if (hasPhone) parts.push(values.phone.trim());
  const missing = parts.filter((part) => !part).length;
  return { missing, percent: Math.round(((parts.length - missing) / parts.length) * 100) };
}

/** A changed password needs 8 or more characters with both letters and numbers. */
export const isAcceptablePassword = (value: string) => value.length >= 8 && /\d/.test(value) && /[A-Za-z]/.test(value);

/** Strength shown under the new password: 0 (empty) to 4 (strong). */
export function passwordScore(value: string): number {
  if (!value) return 0;
  let score = 0;
  if (value.length >= 8) score++;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
  if (/\d/.test(value) && /[A-Za-z]/.test(value)) score++;
  if (/[^A-Za-z0-9]/.test(value)) score++;
  return score;
}

export const passwordChangeSchema = z.object({
  current: z.string().min(1).max(72),
  next: z.string().max(72).refine(isAcceptablePassword),
});
export type PasswordChangeResult = { ok: true } | { ok: false; reason: "none" | "wrong" | "weak" | "failed" };
