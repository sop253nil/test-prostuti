/**
 * The site's AI tutor posts to /api/tutor. In the demo build that request is answered in the
 * browser by Claude (the artifact's "sample" capability) with the project's own tutor instructions.
 */
import { levelLabel } from "@/lib/account";
import { load, sessionUserId } from "./store";

type Sample = ((input: unknown, options?: Record<string, unknown>) => Promise<{ text: string }>) | null;
declare global {
  interface Window {
    claude?: { use?: (name: string) => Promise<unknown> };
  }
}

let samplePromise: Promise<Sample> | null = null;
const getSample = () => {
  samplePromise ??= (window.claude?.use?.("sample") as Promise<Sample> | undefined)?.catch(() => null) ?? Promise.resolve(null);
  return samplePromise;
};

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

type Message = { role: "user" | "assistant"; content: string };

async function answer(body: { messages?: Message[]; voice?: boolean }, signal: AbortSignal | null | undefined, realFetch: typeof fetch): Promise<Response> {
  const me = sessionUserId();
  if (!me) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
  const messages = (body.messages ?? []).filter((m) => m.content?.trim());
  if (!messages.length || messages.at(-1)?.role !== "user") return new Response("{}", { status: 400 });
  const sample = await getSample();
  const level = levelLabel(load().profiles.find((p) => p.id === me)?.level);
  if (!sample) {
    // Outside claude.ai there is no sample capability: a real /api/tutor function (api/tutor.js on Vercel) answers instead.
    try {
      const real = await realFetch("/api/tutor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages, voice: body.voice === true, level }),
        ...(signal ? { signal } : {}),
      });
      if (real.ok) return real;
      return new Response(JSON.stringify({ error: "unavailable" }), { status: real.status === 429 ? 429 : 402 });
    } catch {
      return new Response(JSON.stringify({ error: "unavailable" }), { status: 402 });
    }
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let sent = 0;
      const push = (text: string) => {
        if (text.length > sent) {
          controller.enqueue(encoder.encode(text.slice(sent)));
          sent = text.length;
        }
      };
      try {
        const input = [
          { role: "user", content: `${instructions(level, body.voice)}\n\n(Conversation follows. Answer the last student message.)` },
          { role: "assistant", content: "ঠিক আছে।" },
          ...messages,
        ];
        const result = await sample(input, {
          cache: false,
          ...(signal ? { signal } : {}),
          onText: ({ text }: { text: string }) => {
            if (text && text !== "Thinking...") push(text);
          },
        });
        push(result.text);
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });
  return new Response(stream, { status: 200, headers: { "content-type": "text/plain; charset=utf-8" } });
}

export function installTutor() {
  const original = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url === "/api/tutor" || url.endsWith("/api/tutor")) {
      try {
        return await answer(JSON.parse(String(init?.body ?? "{}")), init?.signal, original);
      } catch {
        return new Response("{}", { status: 500 });
      }
    }
    return original(input, init);
  };
  // Load the capability early so the first question does not wait on it.
  setTimeout(() => void getSample(), 1500);
}
