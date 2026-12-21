import { ArrowUp, AudioLines, ImagePlus, Plus, SquarePen, Square, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import ReactMarkdown from "react-markdown";
import { ArtImage } from "@/components/ArtImage";
import { Lightbulb } from "lucide-react";
import bulbIcon from "@/assets/nav/tutor-bulb.png";
import { supabase } from "@/integrations/supabase/client";
import { VoiceMode } from "@/components/dashboard/VoiceMode";
import { TUTOR_HISTORY, type TutorMessage } from "@/lib/tutor";

const SUGGESTIONS = [
  "দ্বিঘাত সমীকরণ সহজভাবে বোঝাও",
  "সালোকসংশ্লেষণ কী?",
  "ইংরেজি Tense মনে রাখার উপায়",
  "আজকের জন্য একটা পড়ার রুটিন বানাও",
];

const failure = (status: number) => {
  if (status === 401) return "তোমার লগ ইনের মেয়াদ শেষ। আবার লগ ইন করো।";
  if (status === 402) return "AI টিউটর এখন বন্ধ আছে। কিছুক্ষণ পরে আবার চেষ্টা করো।";
  if (status === 429) return "অনেক প্রশ্ন একসাথে এসেছে। একটু পরে আবার চেষ্টা করো।";
  return "উত্তর আনা যায়নি। আবার চেষ্টা করো।";
};

export function TutorChat({ onClose }: { onClose: () => void }) {
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const stop = useRef<AbortController | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = log.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages]);
  useEffect(() => () => { stop.current?.abort(); }, []);
  useEffect(() => {
    if (!menu) return;
    const away = (event: PointerEvent) => { if (!menuRef.current?.contains(event.target as Node)) setMenu(false); };
    const esc = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); setMenu(false); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc, true);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc, true); };
  }, [menu]);

  const newChat = () => {
    stop.current?.abort();
    setMessages([]); setInput(""); setError(""); setBusy(false); setMenu(false);
  };
  const send = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    const history: TutorMessage[] = [...messages, { role: "user", content: question }];
    const show = (answer: string) => setMessages([...history, { role: "assistant", content: answer }]);
    show("");
    setInput("");
    setError("");
    setBusy(true);
    const controller = new AbortController();
    stop.current = controller;
    let answer = "";
    try {
      const { data } = await supabase.auth.getSession();
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${data.session?.access_token ?? ""}`,
        },
        // The tutor has no memory of its own, so the whole conversation goes with each question.
        body: JSON.stringify({ messages: history.slice(-TUTOR_HISTORY) }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        setError(failure(response.status));
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        show(answer);
      }
      if (!answer) setError(failure(0));
    } catch {
      if (!controller.signal.aborted) {
        setError(answer ? "উত্তরটি সম্পূর্ণ আসেনি। আবার জিজ্ঞেস করো।" : failure(0));
      }
    } finally {
      // An answer that never started leaves no empty bubble behind.
      if (!answer) setMessages(history);
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send(input);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send(input);
    }
  };
  const last = messages.at(-1);
  const thinking = busy && last?.role === "assistant" && last.content === "";

  return (
    <section className="db-panel db-tutor" aria-label="AI টিউটর">
      <div className="db-tutor-head">
        <ArtImage className="db-tutor-bulb" src={bulbIcon} size={44} fallback={Lightbulb} />
        <div>
          <h2>AI টিউটর</h2>
          <p className="db-muted">যেকোনো পড়ার প্রশ্ন জিজ্ঞেস করো</p>
        </div>
        <button type="button" className="db-icon-btn db-tutor-close" aria-label="AI টিউটর বন্ধ করো" onClick={onClose}>
          <X size={20} />
        </button>
      </div>

      <div className="db-chat" ref={log} role="log" aria-live="polite" aria-busy={busy}>
        {messages.length === 0 && (
          <div className="db-suggest">
            <p>কী দিয়ে শুরু করবে? একটি বেছে নাও বা নিজের প্রশ্ন লেখো।</p>
            {SUGGESTIONS.map((item) => (
              <button key={item} type="button" onClick={() => void send(item)}>{item}</button>
            ))}
          </div>
        )}
        {messages.map((message, index) =>
          message.role === "user" ? (
            <div key={index} className="db-msg db-msg-user">{message.content}</div>
          ) : message.content ? (
            <div key={index} className="db-msg db-msg-ai"><ReactMarkdown>{message.content}</ReactMarkdown></div>
          ) : null,
        )}
        {thinking && <div className="db-msg db-msg-ai db-dots" aria-label="টিউটর ভাবছে"><i /><i /><i /></div>}
        {error && <p className="db-alert" role="alert">{error}</p>}
      </div>

      <form className="db-ask" onSubmit={submit}>
        <div className="db-plus-wrap" ref={menuRef}>
          <button type="button" className={`db-plus ${menu ? "is-open" : ""}`} aria-label="আরও অপশন" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <Plus size={22} />
          </button>
          {menu && (
            <div className="db-plus-menu" role="menu">
              <button type="button" role="menuitem" onClick={newChat}><SquarePen size={18} /> নতুন চ্যাট শুরু করো</button>
              <button type="button" role="menuitem" disabled aria-disabled="true"><ImagePlus size={18} /> ছবি বা ফাইল যোগ করো <em>শীঘ্রই</em></button>
            </div>
          )}
        </div>
        <textarea aria-label="তোমার প্রশ্ন" rows={1} maxLength={4000} placeholder="তোমার প্রশ্ন লেখো…" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={onKeyDown} />
        {(() => {
          const mode = busy ? "stop" : input.trim() ? "send" : "voice";
          return (
            <button
              key="action"
              type={mode === "send" ? "submit" : "button"}
              className={`db-act is-${mode}`}
              aria-label={mode === "stop" ? "উত্তর থামাও" : mode === "send" ? "প্রশ্ন পাঠাও" : "ভয়েস চ্যাট খোলো"}
              onClick={mode === "stop" ? () => stop.current?.abort() : mode === "voice" ? () => setVoiceOpen(true) : undefined}
            >
              <span className="ic ic-send"><ArrowUp size={20} /></span>
              <span className="ic ic-voice"><AudioLines size={22} /></span>
              <span className="ic ic-stop"><Square size={16} /></span>
            </button>
          );
        })()}
      </form>
      {voiceOpen && (
        <VoiceMode
          history={messages}
          onClose={() => setVoiceOpen(false)}
          onExchange={(question, answer) => setMessages((current) => [...current, { role: "user", content: question }, { role: "assistant", content: answer }])}
        />
      )}
    </section>
  );
}
