/** Demo Google/Apple sign-in: one demo login per provider, kept in this browser. */
import { load, nowIso, save, uid } from "./store";
import { signInAs } from "./supabase";

export const demoLoginEmail = (provider: string) => `demo.${provider}@prostuti.demo`;
const DEMO_NAME: Record<string, string> = { google: "Google শিক্ষার্থী", apple: "Apple শিক্ষার্থী" };

export const lovable = {
  auth: {
    async signInWithOAuth(provider: "google" | "apple", _options?: { redirect_uri?: string }) {
      await new Promise((done) => setTimeout(done, 400));
      const db = load();
      const email = demoLoginEmail(provider);
      let user = db.users.find((row) => row.email === email);
      if (!user) {
        user = { id: uid(), email, password: null, providers: [provider], full_name: DEMO_NAME[provider] ?? "", created_at: nowIso() };
        db.users.push(user);
        db.profiles.push({ id: user.id, full_name: user.full_name, phone: null, level: null, institution: null, photo_updated_at: null });
        save(db);
      }
      signInAs(user.id);
      return { tokens: { access_token: `demo.${user.id}`, refresh_token: `demo-refresh.${user.id}` } };
    },
  },
};
