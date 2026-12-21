import { Check, Ellipsis, Mic, MicOff, Play, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/integrations/supabase/client";
import { TUTOR_HISTORY, type TutorMessage } from "@/lib/tutor";
import { isBengali, pickVoice, takeSentences, type VoiceGender } from "@/lib/voice";

type Phase = "idle" | "listening" | "thinking" | "speaking";
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onspeechstart: (() => void) | null; onend: (() => void) | null; onerror: ((event: { error?: string }) => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
const speechCtor = (): (new () => Recognition) | null => {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

const STORE = "prostuti-tutor-voice";
const STATUS: Record<Phase, string> = { idle: "ট্যাপ করে কথা বলো", listening: "শুনছি…", thinking: "ভাবছি…", speaking: "বলছি…" };
const SAMPLE = "হ্যালো, আমি তোমার এআই টিউটর। চলো একসাথে পড়ি।";
const FAILS: Record<number, string> = {
  401: "তোমার লগ ইনের মেয়াদ শেষ। আবার লগ ইন করো।",
  402: "AI টিউটর এখন বন্ধ আছে। কিছুক্ষণ পরে আবার চেষ্টা করো।",
  429: "অনেক প্রশ্ন একসাথে এসেছে। একটু পরে আবার চেষ্টা করো।",
};

const readGender = (): VoiceGender | null => {
  try { const v = localStorage.getItem(STORE); return v === "male" || v === "female" ? v : null; } catch { return null; }
};

type Props = { history: TutorMessage[]; onExchange: (question: string, answer: string) => void; onClose: () => void };

export function VoiceMode({ history, onExchange, onClose }: Props) {
  const [phase, setPhaseState] = useState<Phase>("idle");
  const [muted, setMuted] = useState(false);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState("");
  const [gender, setGender] = useState<VoiceGender>(() => readGender() ?? "female");
  const [picker, setPicker] = useState(() => readGender() === null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const phaseRef = useRef<Phase>("idle");
  const mutedRef = useRef(false);
  const pickerRef = useRef(picker);
  const alive = useRef(true);
  const turn = useRef(0);
  const rec = useRef<Recognition | null>(null);
  const abort = useRef<AbortController | null>(null);
  const transcript = useRef("");
  const hist = useRef<TutorMessage[]>(history);
  const queue = useRef<string[]>([]);
  const talking = useRef(false);
  const streamDone = useRef(true);
  const level = useRef(0);
  const orb = useRef<HTMLButtonElement>(null);
  const timer = useRef(0);
  const voiceInfo = useRef(pickVoice([] as SpeechSynthesisVoice[], gender));
  const closeBtn = useRef<HTMLButtonElement>(null);

  const setPhase = useCallback((next: Phase) => { phaseRef.current = next; setPhaseState(next); }, []);
  const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;

  useEffect(() => {
    voiceInfo.current = pickVoice(voices, gender);
  }, [voices, gender]);
  useEffect(() => {
    if (!synth) return;
    const read = () => setVoices(synth.getVoices());
    read();
    synth.addEventListener?.("voiceschanged", read);
    return () => synth.removeEventListener?.("voiceschanged", read);
  }, [synth]);

  const stopListening = useCallback(() => {
    const r = rec.current;
    rec.current = null;
    if (r) { r.onend = null; r.onerror = null; r.onresult = null; try { r.abort(); } catch { /* already stopped */ } }
  }, []);
  const stopSpeaking = useCallback(() => {
    queue.current = [];
    talking.current = false;
    window.clearTimeout(timer.current);
    synth?.cancel();
  }, [synth]);

  const listenRef = useRef<() => void>(() => {});
  const ask = useCallback(async (question: string) => {
    const id = ++turn.current;
    stopListening();
    setPhase("thinking");
    setCaption(question);
    setError("");
    const messages: TutorMessage[] = [...hist.current, { role: "user" as const, content: question }].slice(-TUTOR_HISTORY);
    const controller = new AbortController();
    abort.current = controller;
    queue.current = [];
    streamDone.current = false;
    talking.current = false;
    let answer = "";
    let buffer = "";

    const finish = () => {
      if (id !== turn.current) return;
      setPhase("idle");
      if (!mutedRef.current && alive.current && !pickerRef.current) listenRef.current();
    };
    const pump = () => {
      if (id !== turn.current) return;
      const next = queue.current.shift();
      if (!next) {
        talking.current = false;
        if (streamDone.current) finish();
        return;
      }
      talking.current = true;
      setPhase("speaking");
      setCaption(next);
      const { voice, pitch, rate } = voiceInfo.current;
      if (!synth || !voice) {
        // No Bengali voice on this device: show the sentence and pace it by length.
        timer.current = window.setTimeout(pump, Math.min(6000, 700 + next.length * 55));
        return;
      }
      const utterance = new SpeechSynthesisUtterance(next);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.pitch = pitch;
      utterance.rate = rate;
      utterance.onend = pump;
      utterance.onerror = pump;
      synth.speak(utterance);
    };
    const enqueue = (sentences: string[]) => {
      if (!sentences.length) return;
      queue.current.push(...sentences);
      if (!talking.current) pump();
    };

    try {
      const { data } = await supabase.auth.getSession();
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body: JSON.stringify({ messages, voice: true }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        if (id === turn.current) { setError(FAILS[response.status] ?? "উত্তর আনা যায়নি। আবার চেষ্টা করো।"); setPhase("idle"); streamDone.current = true; }
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (id !== turn.current) return;
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        answer += chunk;
        const parts = takeSentences(buffer + chunk);
        buffer = parts.rest;
        enqueue(parts.ready);
      }
      if (id !== turn.current) return;
      const tail = takeSentences(buffer, true);
      enqueue(tail.ready);
      streamDone.current = true;
      if (answer.trim()) {
        hist.current = [...messages, { role: "assistant" as const, content: answer }];
        onExchange(question, answer);
      }
      if (!talking.current) {
        if (!answer.trim()) { setError("উত্তর আনা যায়নি। আবার চেষ্টা করো।"); setPhase("idle"); } else finish();
      }
    } catch {
      if (id === turn.current && !controller.signal.aborted) {
        streamDone.current = true;
        if (!answer) { setError("উত্তর আনা যায়নি। আবার চেষ্টা করো।"); setPhase("idle"); }
      }
    }
  }, [onExchange, setPhase, stopListening, synth]);

  const listen = useCallback(() => {
    if (!alive.current || mutedRef.current || pickerRef.current) return;
    const Ctor = speechCtor();
    if (!Ctor) { setError("এই ব্রাউজারে ভয়েস চলে না। Chrome বা Edge ব্যবহার করো।"); setPhase("idle"); return; }
    stopListening();
    transcript.current = "";
    setCaption("");
    setPhase("listening");
    const r = new Ctor();
    r.lang = "bn-BD"; r.continuous = false; r.interimResults = true;
    r.onspeechstart = () => { level.current = 0.55; };
    r.onresult = (event) => {
      transcript.current = Array.from(event.results).map((x) => x[0]?.transcript ?? "").join("");
      setCaption(transcript.current);
      level.current = Math.min(1, 0.45 + Math.random() * 0.4);
    };
    r.onerror = (event) => {
      const code = event.error ?? "";
      if (code === "no-speech" || code === "aborted") return;
      rec.current = null;
      setPhase("idle");
      setError(code === "not-allowed" || code === "service-not-allowed" ? "মাইক্রোফোনের অনুমতি দাও, তারপর গোলকে ট্যাপ করো।" : "ভয়েস শোনা যায়নি। আবার ট্যাপ করে চেষ্টা করো।");
    };
    r.onend = () => {
      if (rec.current !== r) return;
      rec.current = null;
      if (phaseRef.current !== "listening") return;
      const said = transcript.current.trim();
      if (said) void ask(said);
      else if (alive.current && !mutedRef.current) window.setTimeout(() => phaseRef.current === "listening" && !rec.current && listenRef.current(), 250);
    };
    rec.current = r;
    try { r.start(); } catch { rec.current = null; setPhase("idle"); }
  }, [ask, setPhase, stopListening]);
  listenRef.current = listen;

  // Start listening once, as soon as a voice is chosen.
  useEffect(() => {
    alive.current = true;
    if (!pickerRef.current) listen();
    return () => {
      alive.current = false;
      turn.current += 1;
      abort.current?.abort();
      stopListening();
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { closeBtn.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      if (pickerRef.current && readGender()) { pickerRef.current = false; setPicker(false); listen(); } else onClose();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [listen, onClose]);

  // The orb breathes with the voice: the microphone's activity while listening, a soft wave while speaking.
  useEffect(() => {
    const node = orb.current;
    if (!node) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let smooth = 0;
    const tick = (now: number) => {
      const p = phaseRef.current;
      const t = now / 1000;
      let target = 0.08;
      if (p === "listening") { level.current *= 0.93; target = 0.1 + level.current; }
      else if (p === "speaking") target = 0.3 + 0.2 * Math.sin(t * 7.3) * Math.sin(t * 2.1) + 0.12 * Math.sin(t * 13);
      else if (p === "thinking") target = 0.14 + 0.08 * Math.sin(t * 3);
      smooth += (target - smooth) * 0.14;
      node.style.setProperty("--lvl", (still ? 0.1 : Math.max(0, smooth)).toFixed(3));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const tapOrb = () => {
    if (pickerRef.current) return;
    setError("");
    if (phaseRef.current === "listening") { rec.current?.stop(); return; }
    // Interrupt the tutor (thinking or speaking) and take the turn.
    turn.current += 1;
    abort.current?.abort();
    stopSpeaking();
    streamDone.current = true;
    if (muted) { mutedRef.current = false; setMuted(false); }
    listen();
  };
  const toggleMute = () => {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    if (next) { if (phaseRef.current === "listening") { stopListening(); setPhase("idle"); setCaption(""); } }
    else if (phaseRef.current === "idle") listen();
  };

  const openPicker = () => {
    pickerRef.current = true;
    setPicker(true);
    stopListening();
    if (phaseRef.current === "listening") setPhase("idle");
  };
  const confirmVoice = () => {
    try { localStorage.setItem(STORE, gender); } catch { /* storage unavailable */ }
    stopSpeaking();
    pickerRef.current = false;
    setPicker(false);
    if (phaseRef.current === "idle") listen();
  };
  const preview = (g: VoiceGender) => {
    setGender(g);
    if (!synth) return;
    const { voice, pitch, rate } = pickVoice(voices, g);
    if (!voice) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(SAMPLE);
    u.voice = voice; u.lang = voice.lang; u.pitch = pitch; u.rate = rate;
    synth.speak(u);
  };

  const bengali = voices.some(isBengali);
  const picked = pickVoice(voices, gender);
  const label = muted && phase === "idle" ? "মাইক বন্ধ" : STATUS[phase];

  return createPortal(
    <div className="vm" role="dialog" aria-modal="true" aria-label="AI টিউটরের সাথে ভয়েস চ্যাট" data-phase={phase} data-muted={muted}>
      <div className="vm-bg" aria-hidden="true" />
      <header className="vm-top">
        <span className="vm-chip"><i aria-hidden="true" /> AI টিউটর</span>
        <button type="button" className="vm-round vm-sm" aria-label="ভয়েস বদলাও" onClick={openPicker}><Ellipsis size={20} /></button>
      </header>

      <main className="vm-stage">
        <button type="button" ref={orb} className="vm-orb" onClick={tapOrb} aria-label={phase === "listening" ? "কথা শেষ করো" : phase === "idle" ? "কথা বলা শুরু করো" : "থামিয়ে নিজে বলো"}>
          <span className="vm-glow" aria-hidden="true" />
          <span className="vm-ring r1" aria-hidden="true" /><span className="vm-ring r2" aria-hidden="true" /><span className="vm-ring r3" aria-hidden="true" />
          <span className="vm-sphere" aria-hidden="true"><i className="b1" /><i className="b2" /><i className="b3" /><i className="sheen" /></span>
        </button>
        <p className="vm-status" role="status" aria-live="polite">{label}</p>
        <p className="vm-cap" key={caption} aria-live="off">{caption}</p>
        {error && <p className="vm-err" role="alert">{error}</p>}
      </main>

      <footer className="vm-bar">
        <button type="button" className={`vm-round ${muted ? "is-off" : ""}`} aria-pressed={muted} aria-label={muted ? "মাইক চালু করো" : "মাইক বন্ধ করো"} onClick={toggleMute}>
          {muted ? <MicOff size={22} /> : <Mic size={22} />}
        </button>
        <span className="vm-hint">{phase === "speaking" || phase === "thinking" ? "গোলকে ট্যাপ করে থামাও" : phase === "listening" ? "কথা বলো, আমি শুনছি" : ""}</span>
        <button type="button" ref={closeBtn} className="vm-round" aria-label="ভয়েস চ্যাট বন্ধ করো" onClick={onClose}><X size={24} /></button>
      </footer>

      {picker && (
        <div className="vm-sheet-wrap">
          <section className="vm-sheet" aria-label="ভয়েস বেছে নাও">
            <h2>টিউটরের কণ্ঠ বেছে নাও</h2>
            <p>শুনে দেখতে কার্ডে ট্যাপ করো। পরে যেকোনো সময় বদলাতে পারবে।</p>
            <div className="vm-voices" role="radiogroup" aria-label="কণ্ঠ">
              {([["female", "নারী কণ্ঠ", "নরম ও স্পষ্ট"], ["male", "পুরুষ কণ্ঠ", "গম্ভীর ও শান্ত"]] as const).map(([g, name, note]) => (
                <button key={g} type="button" role="radio" aria-checked={gender === g} className={`vm-voice ${gender === g ? "is-sel" : ""}`} onClick={() => preview(g)}>
                  <span className="vm-v-ic" aria-hidden="true"><Play size={16} fill="currentColor" /></span>
                  <b>{name}</b><small>{note}</small>
                  <span className="vm-v-tick" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
                </button>
              ))}
            </div>
            {!bengali && <p className="vm-note">এই ডিভাইসে বাংলা ভয়েস পাওয়া যায়নি, তাই টিউটরের উত্তর পর্দায় লেখা দেখাবে। Chrome বা Edge-এ বাংলা ভয়েস সাধারণত থাকে।</p>}
            {bengali && !picked.exact && <p className="vm-note">এই ডিভাইসে একটি বাংলা ভয়েস আছে, তাই নারী ও পুরুষ কণ্ঠে শুধু সুরের উচ্চতা বদলাবে।</p>}
            <button type="button" className="btn p vm-go" onClick={confirmVoice}>এটাই ঠিক আছে, শুরু করো</button>
          </section>
        </div>
      )}
    </div>,
    document.body,
  );
}
