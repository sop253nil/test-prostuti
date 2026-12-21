import type { TutorMessage } from "./tutor";

/**
 * Fallback for hosting outside Lovable: any OpenAI-compatible provider, used when LOVABLE_API_KEY is not set.
 *   TUTOR_API_KEY (required), TUTOR_BASE_URL (default: Google Gemini's OpenAI endpoint), TUTOR_MODEL (default gemini-2.5-flash).
 */
export const providerConfigured = () => Boolean(process.env["TUTOR_API_KEY"]) && !process.env["LOVABLE_API_KEY"];

export async function streamFromProvider(instructions: string, messages: TutorMessage[], voice: boolean, signal: AbortSignal): Promise<Response> {
  const base = (process.env["TUTOR_BASE_URL"] || "https://generativelanguage.googleapis.com/v1beta/openai").replace(/\/+$/, "");
  const upstream = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env["TUTOR_API_KEY"]}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env["TUTOR_MODEL"] || "gemini-2.5-flash",
      stream: true,
      max_tokens: voice ? 400 : 1500,
      messages: [{ role: "system", content: instructions }, ...messages],
    }),
    signal,
  }).catch(() => null);
  if (!upstream) return Response.json({ error: "upstream_unreachable" }, { status: 502 });
  if (!upstream.ok || !upstream.body) {
    console.error("Tutor provider error", upstream.status);
    return Response.json({ error: "provider_error" }, { status: upstream.status === 429 || upstream.status === 402 ? upstream.status : 502 });
  }
  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let pending = "";
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return controller.close();
        pending += decoder.decode(value, { stream: true });
        const lines = pending.split("\n");
        pending = lines.pop() ?? "";
        let out = "";
        for (const line of lines) {
          const text = line.trim();
          if (!text.startsWith("data:")) continue;
          const data = text.slice(5).trim();
          if (data === "[DONE]") continue;
          try {
            const delta = (JSON.parse(data) as { choices?: { delta?: { content?: unknown } }[] }).choices?.[0]?.delta?.content;
            if (typeof delta === "string") out += delta;
          } catch {
            /* keep-alive or partial line */
          }
        }
        if (out) return controller.enqueue(encoder.encode(out));
      }
    },
    cancel: () => reader.cancel(),
  });
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}
