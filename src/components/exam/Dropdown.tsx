import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type DropdownOption<T extends string | number> = {
  value: T;
  label: string;
  hint?: string;
  icon?: ReactNode;
};

type Props<T extends string | number> = {
  label: string;
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  leading?: ReactNode;
  disabled?: boolean;
  placeholder?: string;
};

/** Accessible custom select: a button + listbox in a popover, with keyboard support. */
export function Dropdown<T extends string | number>({ label, value, options, onChange, leading, disabled, placeholder }: Props<T>) {
  const [open, setOpen] = useState(false);
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value));
  const [active, setActive] = useState(selectedIndex);
  const listRef = useRef<HTMLUListElement>(null);
  const uid = useId();
  const current = options.find((o) => o.value === value);

  useEffect(() => { if (open) setActive(selectedIndex); }, [open, selectedIndex]);
  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    setOpen(false);
  };

  const onKey = (event: KeyboardEvent) => {
    const last = options.length - 1;
    if (event.key === "ArrowDown") { event.preventDefault(); setActive((i) => Math.min(last, i + 1)); }
    else if (event.key === "ArrowUp") { event.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (event.key === "Home") { event.preventDefault(); setActive(0); }
    else if (event.key === "End") { event.preventDefault(); setActive(last); }
    else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); choose(active); }
  };

  return (
    <div className="ex-field">
      <span className="ex-field-l" id={`${uid}-l`}>{label}</span>
      <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
        <PopoverPrimitive.Trigger asChild disabled={disabled}>
          <button type="button" className="ex-select ex-dd-trigger" aria-haspopup="listbox" aria-expanded={open} aria-labelledby={`${uid}-l ${uid}-v`} data-open={open} disabled={disabled}>
            {leading}
            <span className="ex-dd-value" id={`${uid}-v`}>{current?.label ?? placeholder ?? "—"}</span>
            <ChevronDown size={18} aria-hidden="true" className="ex-dd-chev" />
          </button>
        </PopoverPrimitive.Trigger>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            className="ex-dd-panel"
            align="start"
            sideOffset={8}
            collisionPadding={12}
            onOpenAutoFocus={(event) => { event.preventDefault(); listRef.current?.focus(); }}
          >
            <ul ref={listRef} role="listbox" tabIndex={0} aria-labelledby={`${uid}-l`} aria-activedescendant={`${uid}-o${active}`} className="ex-dd-list" onKeyDown={onKey}>
              {options.map((option, index) => {
                const selected = option.value === value;
                return (
                  <li
                    key={String(option.value)}
                    id={`${uid}-o${index}`}
                    data-i={index}
                    role="option"
                    aria-selected={selected}
                    data-active={index === active}
                    className="ex-dd-opt"
                    onMouseMove={() => setActive(index)}
                    onClick={() => choose(index)}
                  >
                    {option.icon && <span className="ex-dd-ico">{option.icon}</span>}
                    <span className="ex-dd-txt">
                      <b>{option.label}</b>
                      {option.hint && <small>{option.hint}</small>}
                    </span>
                    <Check size={17} aria-hidden="true" className="ex-dd-check" />
                  </li>
                );
              })}
            </ul>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </div>
  );
}
