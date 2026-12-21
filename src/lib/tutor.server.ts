import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { levelLabel } from "./account";
import { tutorRequestSchema } from "./tutor";
import { providerConfigured, streamFromProvider } from "./tutor.provider";

const json = (status: number, error: string) => Response.json({ error }, { status });

/** Verifies the caller's session and returns their study level; null when not signed in. */
async function signedInStudent(request: Request): Promise<{ level: string | null } | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!token || !url || !key) return null;

  const supabase = createClient<Database>(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getClaims(token);
  const userId = data?.claims.sub;
  if (error || !userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("level")
    .eq("id", userId)
    .maybeSingle();
  let level = levelLabel(profile?.level);
  if (!level && profile?.level) {
    const { data: row } = await supabase.from("levels" as never).select("label").eq("value", profile.level).maybeSingle();
    level = (row as { label: string } | null)?.label ?? null;
  }
  return { level };
}

const instructions = (level: string | null, voice = false) =>
  [
    "You are the AI tutor of প্রস্তুতি, a study app for Bangladeshi school and college students (class 6 to HSC, NCTB curriculum).",
    level ? `The student studies at this level: ${level}. Pitch explanations to it.` : "",
    "Reply in simple, friendly Bengali unless the student writes in another language; then reply in theirs.",
    "Explain step by step, show the working for maths and science problems, and end with a short check question or a next step when it helps.",
    "Write maths in plain text (x^2, sqrt, fractions as a/b), never LaTeX. Use short Markdown: brief paragraphs, lists, bold for key terms.",
    "Stay on studies, exams and study habits. If you are not sure of a fact, say so instead of guessing.",
    voice
      ? "This is a spoken conversation: the answer will be read aloud. Reply in 2 to 4 short, natural sentences, like a friendly teacher talking. No Markdown, no lists, no symbols, no emojis; say numbers and formulas in words. Ask at most one short follow-up question."
      : "",
  ]
    .filter(Boolean)
    .join("\n");

/** Streams the tutor's answer as plain text to a signed-in student. */
export async function answerStudent(request: Request): Promise<Response> {
  const student = await signedInStudent(request);
  if (!student) return json(401, "unauthorized");

  const parsed = tutorRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json(400, "invalid_request");

  if (providerConfigured()) return streamFromProvider(instructions(student.level, parsed.data.voice), parsed.data.messages, parsed.data.voice === true, request.signal);

  let events: AsyncIterator<{ type: string; delta?: unknown }>;
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: instructions(student.level, parsed.data.voice),
      input: parsed.data.messages,
      reasoning: { effort: "low" },
    });
    events = stream[Symbol.asyncIterator]();
  } catch (error) {
    if (!(error instanceof GatewayError)) throw error;
    console.error("Tutor request failed:", error.code, error.httpStatus, error.ids);
    const status = error.httpStatus === 402 || error.httpStatus === 429 ? error.httpStatus : 502;
    return json(status, error.code);
  }

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        for (;;) {
          const { value, done } = await events.next();
          if (done) return controller.close();
          if (value.type === "response.output_text.delta" && typeof value.delta === "string") {
            return controller.enqueue(encoder.encode(value.delta));
          }
        }
      } catch (error) {
        console.error("Tutor stream failed:", error instanceof GatewayError ? error.code : error);
        controller.error(error);
      }
    },
  });
  return new Response(body, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
