import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Atom, BookOpen, Calculator, FlaskConical, Monitor, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { subjectById, type IconKey } from "@/lib/exam/bank";
import { hashSeed } from "@/lib/exam/engine";

const PALETTE: [string, string][] = [["#57cbff", "#1190c7"], ["#8d9bff", "#4b57e0"], ["#4be0b8", "#0a9a7c"], ["#ffb35c", "#e8590c"], ["#ff8fb1", "#d6336c"], ["#b197fc", "#7048e8"], ["#69db7c", "#2f9e44"], ["#ffd43b", "#e67700"]];
const ICONS: Record<IconKey, LucideIcon> = { monitor: Monitor, atom: Atom, flask: FlaskConical, calculator: Calculator };

/** A rounded gradient tile carrying the subject's icon. */
export function SubjectTile({ subjectId, size = 44 }: { subjectId: string; size?: number }) {
  const subject = subjectById(subjectId);
  // Subjects from the Question Bank get a steady colour of their own, picked from the subject id.
  const dynamic = subject ? null : PALETTE[hashSeed(subjectId) % PALETTE.length]!;
  const Icon = subject ? ICONS[subject.icon] : BookOpen;
  return (
    <span className="ex-tile" style={{ width: size, height: size, background: `linear-gradient(145deg,${subject?.hue ?? dynamic?.[0]},${subject?.hue2 ?? dynamic?.[1]})` }} aria-hidden="true">
      <Icon size={Math.round(size * 0.5)} />
    </span>
  );
}

/** Re-renders every `ms` so countdowns stay live; paused while the tab is hidden. */
export function useNow(ms = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => !document.hidden && setNow(new Date()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

type ConfirmProps = {
  open: boolean;
  title: string;
  text: ReactNode;
  confirm: string;
  cancel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};
export function ConfirmDialog({ open, title, text, confirm, cancel = "ফিরে যাও", danger, onConfirm, onCancel }: ConfirmProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ed-overlay" />
        <DialogPrimitive.Content className="ex-confirm" aria-describedby="ex-confirm-text">
          <DialogPrimitive.Title>{title}</DialogPrimitive.Title>
          <DialogPrimitive.Description id="ex-confirm-text" asChild>
            <div className="ex-confirm-text">{text}</div>
          </DialogPrimitive.Description>
          <div className="ex-confirm-actions">
            <button type="button" className="ex-btn ex-btn-ghost" onClick={onCancel}>{cancel}</button>
            <button type="button" className={`ex-btn ${danger ? "ex-btn-danger" : "ex-btn-primary"}`} onClick={onConfirm}>{confirm}</button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
