/**
 * Browser versions of the server functions in src/lib/account.functions.ts, with the same
 * input checks (the project's own zod schemas) and the same results.
 */
import {
  checkPhoneSchema,
  isProfileComplete,
  linkSchema,
  passwordChangeSchema,
  personalSchema,
  phoneToEmail,
  profileSchema,
  registerSchema,
  unlinkSchema,
  type LinkResult,
  type PasswordChangeResult,
  type PersonalResult,
  type RegisterResult,
} from "@/lib/account";
import { load, nowIso, save, sessionUserId, setSessionUserId, uid } from "./store";
import { demoLoginEmail } from "./lovable";

type Call<I> = { data: I };
const wait = () => new Promise((done) => setTimeout(done, 250));

function requireUser() {
  const id = sessionUserId();
  if (!id) throw new Error("Unauthorized");
  return id;
}

const phoneTaken = (phone: string, except?: string) =>
  load().profiles.some((profile) => profile.phone === phone && profile.id !== except);

export async function checkPhone({ data }: Call<unknown>) {
  const { phone } = checkPhoneSchema.parse(data);
  await wait();
  return { exists: phoneTaken(phone) };
}

export async function registerAccount({ data }: Call<unknown>): Promise<RegisterResult> {
  const input = registerSchema.parse(data);
  await wait();
  if (phoneTaken(input.phone)) return { ok: false, reason: "exists" };
  const db = load();
  const id = uid();
  db.users.push({
    id,
    email: phoneToEmail(input.phone),
    password: input.password,
    providers: ["email"],
    full_name: input.name,
    created_at: nowIso(),
  });
  db.profiles.push({
    id,
    full_name: input.name,
    phone: input.phone,
    level: input.level,
    institution: input.institution,
    photo_updated_at: null,
  });
  save(db);
  return { ok: true };
}

export async function completeProfile({ data }: Call<unknown>) {
  const input = profileSchema.parse(data);
  const id = requireUser();
  await wait();
  const db = load();
  const profile = db.profiles.find((row) => row.id === id);
  if (!profile) return { ok: false };
  if (isProfileComplete(profile)) return { ok: true };
  Object.assign(profile, { full_name: input.name, level: input.level, institution: input.institution });
  const user = db.users.find((row) => row.id === id);
  if (user) user.full_name = input.name;
  save(db);
  return { ok: true };
}

export async function linkAccount({ data }: Call<unknown>): Promise<LinkResult> {
  const { provider } = linkSchema.parse(data);
  const owner = requireUser();
  await wait();
  const db = load();
  const ownerRow = db.users.find((row) => row.id === owner);
  if (!ownerRow) return { ok: false, reason: "failed" };
  if (ownerRow.providers.includes(provider) || db.account_links.some((row) => row.owner_id === owner && row.provider === provider)) {
    return { ok: false, reason: "own" };
  }
  const email = demoLoginEmail(provider);
  let login = db.users.find((row) => row.email === email);
  if (login) {
    const profile = db.profiles.find((row) => row.id === login?.id);
    if (isProfileComplete(profile)) return { ok: false, reason: "account" };
    if (db.account_links.some((row) => row.linked_user_id === login?.id)) return { ok: false, reason: "taken" };
  } else {
    login = { id: uid(), email, password: null, providers: [provider], full_name: "", created_at: nowIso() };
    db.users.push(login);
    db.profiles.push({ id: login.id, full_name: null, phone: null, level: null, institution: null, photo_updated_at: null });
  }
  db.account_links.push({ owner_id: owner, linked_user_id: login.id, provider, email });
  save(db);
  return { ok: true };
}

export async function unlinkAccount({ data }: Call<unknown>) {
  const { provider } = unlinkSchema.parse(data);
  const owner = requireUser();
  await wait();
  const db = load();
  const link = db.account_links.find((row) => row.owner_id === owner && row.provider === provider);
  if (!link) return { ok: true };
  db.account_links = db.account_links.filter((row) => row !== link);
  db.users = db.users.filter((row) => row.id !== link.linked_user_id);
  db.profiles = db.profiles.filter((row) => row.id !== link.linked_user_id);
  save(db);
  return { ok: true };
}

/** A bound Google or Apple login signs in as the student it belongs to. */
export async function resolveLinkedAccount() {
  const id = requireUser();
  const link = load().account_links.find((row) => row.linked_user_id === id);
  return { tokenHash: link ? `owner:${link.owner_id}` : null };
}

export async function savePersonalInfo({ data }: Call<unknown>): Promise<PersonalResult> {
  const input = personalSchema.parse(data);
  const id = requireUser();
  await wait();
  const db = load();
  const profile = db.profiles.find((row) => row.id === id);
  const user = db.users.find((row) => row.id === id);
  if (!profile || !user) return { ok: false, reason: "failed" };
  const oldPhone = profile.phone;
  if (oldPhone && !input.phone) return { ok: false, reason: "failed" };
  const newPhone = input.phone && input.phone !== oldPhone ? input.phone : null;
  if (newPhone && phoneTaken(newPhone, id)) return { ok: false, reason: "exists" };
  if (input.photo === "remove") {
    delete db.avatars[id];
    profile.photo_updated_at = null;
  } else if (input.photo !== "keep") {
    db.avatars[id] = input.photo;
    profile.photo_updated_at = nowIso();
  }
  Object.assign(profile, { full_name: input.name, level: input.level, institution: input.institution });
  user.full_name = input.name;
  if (newPhone) {
    profile.phone = newPhone;
    user.email = phoneToEmail(newPhone);
  }
  save(db);
  return { ok: true, phoneChanged: Boolean(newPhone) };
}

export async function deleteAccount() {
  const id = requireUser();
  await wait();
  const db = load();
  const shells = db.account_links.filter((row) => row.owner_id === id).map((row) => row.linked_user_id);
  const gone = new Set([id, ...shells]);
  db.users = db.users.filter((row) => !gone.has(row.id));
  db.profiles = db.profiles.filter((row) => !gone.has(row.id));
  db.study_sessions = db.study_sessions.filter((row) => row.user_id !== id);
  db.user_settings = db.user_settings.filter((row) => row["user_id"] !== id);
  db.account_links = db.account_links.filter((row) => row.owner_id !== id);
  delete db.avatars[id];
  save(db);
  setSessionUserId(null);
  return { ok: true };
}

export async function changePassword({ data }: Call<unknown>): Promise<PasswordChangeResult> {
  const input = passwordChangeSchema.parse(data);
  const id = requireUser();
  await wait();
  const db = load();
  const profile = db.profiles.find((row) => row.id === id);
  const user = db.users.find((row) => row.id === id);
  if (!profile?.phone || !user) return { ok: false, reason: "none" };
  if (user.password !== input.current) return { ok: false, reason: "wrong" };
  user.password = input.next;
  save(db);
  return { ok: true };
}
