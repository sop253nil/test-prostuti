import { useEffect, useRef, useState } from "react";
import { ArtImage } from "@/components/ArtImage";
import { Lightbulb } from "lucide-react";
import bulbIcon from "@/assets/nav/tutor-bulb.png";
import { TutorChat } from "@/components/dashboard/TutorChat";

/** Floating AI tutor: the chat stays mounted while closed so a conversation survives closing it. */
export function TutorFab() {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector("textarea")?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <div className="db-tutor-pop" id="db-tutor-pop" ref={panel} data-open={open} inert={!open}>
        <TutorChat onClose={() => setOpen(false)} />
      </div>
      <button
        type="button"
        ref={button}
        className="db-fab"
        data-open={open}
        aria-label={open ? "AI টিউটর বন্ধ করো" : "AI টিউটর খোলো"}
        aria-expanded={open}
        aria-controls="db-tutor-pop"
        onClick={() => setOpen((current) => !current)}
      >
        <ArtImage src={bulbIcon} size={46} fallback={Lightbulb} />
        <span>AI টিউটর</span>
      </button>
    </>
  );
}
