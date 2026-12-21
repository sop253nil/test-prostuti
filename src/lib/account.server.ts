import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { User } from "@supabase/supabase-js";
import {
  isProfileComplete,
  linkBlocker,
  PHOTO_PREFIX,
  phoneToEmail,
  type LinkProvider,
  type LinkResult,
  type PasswordChangeResult,
  type PersonalInput,
  type PersonalResult,
  type ProfileInput,
  type RegisterInput,
  type RegisterResult,
  LEVELS,
} from "./account";

/** True when the level exists in the levels table (or, if that table cannot be read, among the built-in ones). */
async function levelExists(value: string, onlyActive: boolean): Promise<boolean> {
  const { data, error } = await supabaseAdmin.from("levels" as never).select("value, active").eq("value", value).maybeSingle();
  if (error) return LEVELS.some((level) => level.value === value);
  const row = data as { active: boolean } | null;
  return row !== null && (!onlyActive || row.active);
}

/** Profiles are private, so the "is this number registered?" check runs with server privileges. */
export async function phoneExists(phone: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("phone", phone)
    .maybeSingle();
  if (error) throw new Error("Could not check the mobile number");
  return data !== null;
}

export async function createPhoneAccount(input: RegisterInput): Promise<RegisterResult> {
  if (!(await levelExists(input.level, true))) return { ok: false, reason: "failed" };
  if (await phoneExists(input.phone)) return { ok: false, reason: "exists" };

  // The number has no inbox to confirm, so the account is created already confirmed.
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: phoneToEmail(input.phone),
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: input.name, ...(input.referralCode ? { referred_by: input.referralCode } : {}) },
  });
  if (error || !data.user) {
    console.error("Account creation failed:", error?.code ?? error?.message);
    if (error?.code === "email_exists") return { ok: false, reason: "exists" };
    if (error?.code === "weak_password") return { ok: false, reason: "weak" };
    return { ok: false, reason: "failed" };
  }

  const { error: profileError } = await supabaseAdmin.from("profiles").upsert({
    id: data.user.id,
    full_name: input.name,
    phone: input.phone,
    level: input.level,
    institution: input.institution,
  });
  if (profileError) {
    console.error("Profile save failed:", profileError.code);
    await supabaseAdmin.auth.admin.deleteUser(data.user.id);
    return { ok: false, reason: profileError.code === "23505" ? "exists" : "failed" };
  }
  return { ok: true };
}

/** First sign-in with Google or Apple: fills in the profile once; a finished profile is left alone. */
export async function completeSocialProfile(userId: string, input: ProfileInput): Promise<{ ok: boolean }> {
  if (!(await levelExists(input.level, true))) return { ok: false };
  const { data: current, error } = await supabaseAdmin
    .from("profiles")
    .select("level, institution")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    console.error("Profile lookup failed:", error.code);
    return { ok: false };
  }
  if (isProfileComplete(current)) return { ok: true };

  const { error: saveError } = await supabaseAdmin.from("profiles").upsert({
    id: userId,
    full_name: input.name,
    level: input.level,
    institution: input.institution,
  });
  if (saveError) {
    console.error("Profile save failed:", saveError.code);
    return { ok: false };
  }
  return { ok: true };
}

const providersOf = (user: User | null | undefined): string[] => {
  const list: unknown = user?.app_metadata["providers"];
  return Array.isArray(list) ? list.filter((item): item is string => typeof item === "string") : [];
};

/**
 * Binds a Google or Apple login to the signed-in student. `token` is the access token the picked
 * login was just issued, which proves the student controls it.
 */
export async function linkSocialAccount(ownerId: string, provider: LinkProvider, token: string): Promise<LinkResult> {
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  const login = data.user;
  if (error || !login) return { ok: false, reason: "failed" };
  // Same verified email: the auth system already attached the provider to this very account.
  if (login.id === ownerId) return providersOf(login).includes(provider) ? { ok: true } : { ok: false, reason: "provider" };

  const ids = [ownerId, login.id];
  const [owner, profiles, links] = await Promise.all([
    supabaseAdmin.auth.admin.getUserById(ownerId),
    supabaseAdmin.from("profiles").select("id, level, institution").in("id", ids),
    supabaseAdmin
      .from("account_links")
      .select("linked_user_id, owner_id, provider")
      .or(`linked_user_id.in.(${ids.join(",")}),owner_id.in.(${ids.join(",")})`),
  ]);
  if (owner.error || profiles.error || links.error) {
    console.error("Link lookup failed:", owner.error?.code ?? profiles.error?.code ?? links.error?.code);
    return { ok: false, reason: "failed" };
  }
  const profileOf = (id: string) => profiles.data.find((row) => row.id === id);
  // Only a finished student account can own links; a bound login never can.
  if (!isProfileComplete(profileOf(ownerId)) || links.data.some((row) => row.linked_user_id === ownerId)) {
    return { ok: false, reason: "failed" };
  }
  if (links.data.some((row) => row.linked_user_id === login.id && row.owner_id === ownerId)) return { ok: true };

  const loginProvider: unknown = login.app_metadata["provider"];
  const reason = linkBlocker({
    provider,
    loginProvider: typeof loginProvider === "string" ? loginProvider : null,
    ownerHasProvider:
      providersOf(owner.data.user).includes(provider) ||
      links.data.some((row) => row.owner_id === ownerId && row.provider === provider),
    loginHasAccount: isProfileComplete(profileOf(login.id)),
    loginLinkedElsewhere: links.data.some((row) => row.linked_user_id === login.id || row.owner_id === login.id),
  });
  if (reason) return { ok: false, reason };

  const { error: saveError } = await supabaseAdmin
    .from("account_links")
    .insert({ linked_user_id: login.id, owner_id: ownerId, provider, email: login.email ?? null });
  if (saveError) {
    console.error("Link save failed:", saveError.code);
    return { ok: false, reason: saveError.code === "23505" ? "taken" : "failed" };
  }
  return { ok: true };
}

/** Removes a bound login, and the empty account behind it so it can be used afresh later. */
export async function unlinkSocialAccount(ownerId: string, provider: LinkProvider): Promise<{ ok: boolean }> {
  const { data: link, error } = await supabaseAdmin
    .from("account_links")
    .delete()
    .eq("owner_id", ownerId)
    .eq("provider", provider)
    .select("linked_user_id")
    .maybeSingle();
  if (error) {
    console.error("Unlink failed:", error.code);
    return { ok: false };
  }
  if (!link) return { ok: true };
  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("level, institution")
    .eq("id", link.linked_user_id)
    .maybeSingle();
  if (!isProfileComplete(profile)) {
    const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(link.linked_user_id);
    if (deleteError) console.error("Bound login cleanup failed:", deleteError.code);
  }
  return { ok: true };
}

/**
 * A bound Google or Apple login signs in as the student it belongs to: returns a one-time
 * sign-in token for that student, or null when this login is not bound to anyone.
 */
export async function ownerSignInToken(loginId: string): Promise<{ tokenHash: string | null }> {
  const { data: link, error } = await supabaseAdmin
    .from("account_links")
    .select("owner_id")
    .eq("linked_user_id", loginId)
    .maybeSingle();
  if (error) throw new Error("Could not check linked accounts");
  if (!link) return { tokenHash: null };
  const owner = await supabaseAdmin.auth.admin.getUserById(link.owner_id);
  const email = owner.data.user?.email;
  if (!email) return { tokenHash: null };
  const { data, error: linkError } = await supabaseAdmin.auth.admin.generateLink({ type: "magiclink", email });
  if (linkError) {
    console.error("Owner sign-in token failed:", linkError.code);
    throw new Error("Could not sign in to the linked account");
  }
  return { tokenHash: data.properties.hashed_token };
}

const photoPath = (userId: string) => `${userId}/avatar.jpg`;

/** The JPEG bytes of a photo data URL, or null when it is not a JPEG. */
function decodePhoto(dataUrl: string): Uint8Array | null {
  try {
    const binary = atob(dataUrl.slice(PHOTO_PREFIX.length));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? bytes : null;
  } catch {
    return null;
  }
}

/**
 * Saves the personal information page. A phone account's number is also its login, so a new
 * number moves the login with it; Google and Apple accounts have no number to change.
 */
export async function updatePersonalInfo(userId: string, input: PersonalInput): Promise<PersonalResult> {
  if (!(await levelExists(input.level, false))) return { ok: false, reason: "failed" };
  const { data: current, error } = await supabaseAdmin.from("profiles").select("phone").eq("id", userId).maybeSingle();
  if (error || !current) {
    console.error("Profile lookup failed:", error?.code);
    return { ok: false, reason: "failed" };
  }

  const oldPhone = current.phone;
  if (oldPhone && !input.phone) return { ok: false, reason: "failed" };
  const newPhone = oldPhone && input.phone && input.phone !== oldPhone ? input.phone : null;
  if (newPhone && (await phoneExists(newPhone))) return { ok: false, reason: "exists" };

  let photo: { photo_updated_at: string | null } | null = null;
  if (input.photo === "remove") {
    const { error: removeError } = await supabaseAdmin.storage.from("avatars").remove([photoPath(userId)]);
    if (removeError) console.error("Photo removal failed:", removeError.message);
    photo = { photo_updated_at: null };
  } else if (input.photo !== "keep") {
    const bytes = decodePhoto(input.photo);
    const upload = bytes
      ? await supabaseAdmin.storage.from("avatars").upload(photoPath(userId), bytes, { contentType: "image/jpeg", upsert: true })
      : null;
    if (!upload || upload.error) {
      console.error("Photo upload failed:", upload?.error?.message ?? "not a JPEG");
      return { ok: false, reason: "failed" };
    }
    photo = { photo_updated_at: new Date().toISOString() };
  }

  // The number moves only if it is still the one read above, so two saves at once cannot
  // leave the profile and the login on different numbers: the second one changes nothing.
  let save = supabaseAdmin
    .from("profiles")
    .update({
      full_name: input.name,
      level: input.level,
      institution: input.institution,
      ...(newPhone ? { phone: newPhone } : {}),
      ...photo,
    })
    .eq("id", userId);
  if (newPhone && oldPhone) save = save.eq("phone", oldPhone);
  const { data: savedRows, error: saveError } = await save.select("id");
  if (saveError || savedRows.length === 0) {
    console.error("Profile save failed:", saveError?.code ?? "number changed meanwhile");
    return { ok: false, reason: saveError?.code === "23505" ? "exists" : "failed" };
  }

  if (newPhone && oldPhone) {
    const { error: loginError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      email: phoneToEmail(newPhone),
      email_confirm: true,
    });
    if (loginError) {
      console.error("Login number change failed:", loginError.code);
      // The login stayed on the old number, so the profile goes back to it too.
      const { error: undoError } = await supabaseAdmin.from("profiles").update({ phone: oldPhone }).eq("id", userId).eq("phone", newPhone);
      if (undoError) console.error("Number rollback failed:", undoError.code);
      return { ok: false, reason: loginError.code === "email_exists" ? "exists" : "failed" };
    }
  }
  return { ok: true, phoneChanged: Boolean(newPhone) };
}

/** Permanently removes a student: the account, everything stored for it, its photo and its bound logins. */
export async function deleteStudentAccount(userId: string): Promise<{ ok: boolean }> {
  const { data: links, error } = await supabaseAdmin.from("account_links").select("linked_user_id").eq("owner_id", userId);
  if (error) {
    console.error("Linked login lookup failed:", error.code);
    return { ok: false };
  }
  // Bound logins and the photo go first, while the account still says which ones are its own:
  // if any step fails the student is still signed in and can simply try again.
  for (const link of links) {
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("level, institution")
      .eq("id", link.linked_user_id)
      .maybeSingle();
    if (profileError) {
      console.error("Bound login lookup failed:", profileError.code);
      return { ok: false };
    }
    // A login that has become a full student account of its own is never deleted.
    if (!isProfileComplete(profile)) {
      const { error: shellError } = await supabaseAdmin.auth.admin.deleteUser(link.linked_user_id);
      if (shellError && shellError.code !== "user_not_found") {
        console.error("Bound login cleanup failed:", shellError.code);
        return { ok: false };
      }
    }
    const { error: unlinkError } = await supabaseAdmin.from("account_links").delete().eq("linked_user_id", link.linked_user_id).eq("owner_id", userId);
    if (unlinkError) {
      console.error("Link removal failed:", unlinkError.code);
      return { ok: false };
    }
  }
  const { error: photoError } = await supabaseAdmin.storage.from("avatars").remove([photoPath(userId)]);
  if (photoError) {
    console.error("Photo removal failed:", photoError.message);
    return { ok: false };
  }

  // Deleting the account removes its profile, study records and settings with it.
  const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (deleteError) {
    console.error("Account deletion failed:", deleteError.code);
    return { ok: false };
  }
  return { ok: true };
}

/** True when `password` is the current password of the phone account behind `phone`. */
async function passwordMatches(phone: string, password: string): Promise<boolean> {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const client = createClient(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    // Opaque sb_ keys are not JWTs: send only apikey, not the default Authorization bearer.
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const { data, error } = await client.auth.signInWithPassword({ email: phoneToEmail(phone), password });
  if (error || !data.session) return false;
  // Ends only the session this check opened, never the student's own.
  await client.auth.signOut({ scope: "local" });
  return true;
}

/** Changes a phone account's password once the student proves the current one. */
export async function changeStudentPassword(userId: string, current: string, next: string): Promise<PasswordChangeResult> {
  const { data: profile, error } = await supabaseAdmin.from("profiles").select("phone").eq("id", userId).maybeSingle();
  if (error) {
    console.error("Profile lookup failed:", error.code);
    return { ok: false, reason: "failed" };
  }
  // Google and Apple accounts have no password of their own.
  if (!profile?.phone) return { ok: false, reason: "none" };
  if (!(await passwordMatches(profile.phone, current))) return { ok: false, reason: "wrong" };

  const { error: saveError } = await supabaseAdmin.auth.admin.updateUserById(userId, { password: next });
  if (saveError) {
    console.error("Password change failed:", saveError.code);
    return { ok: false, reason: saveError.code === "weak_password" ? "weak" : "failed" };
  }
  return { ok: true };
}
