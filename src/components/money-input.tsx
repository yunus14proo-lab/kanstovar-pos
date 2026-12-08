"use client";

import { useState } from "react";

import { Input } from "@/components/ui/input";
import { fromMinor, isValidMoneyInput, toMinor } from "@/lib/money-client";
import { cn } from "@/lib/utils";

type MoneyInputProps = {
  id?: string;
  /** Qiymat tiyinda (butun son). */
  minor: number;
  onChange: (minor: number) => void;
  disabled?: boolean;
  label?: string;
  className?: string;
  placeholder?: string;
};

/**
 * Pul kiritish maydoni.
 *
 * Matn holati MAHALLIY saqlanadi, store'ga esa faqat to'g'ri qiymat yoziladi.
 * Aks holda "12" yozilganda u darhol "12.00" ga aylanib, kiritishni davom
 * ettirib bo'lmas edi.
 */
export function MoneyInput({
  id,
  minor,
  onChange,
  disabled,
  label,
  className,
  placeholder,
}: MoneyInputProps) {
  const [text, setText] = useState(() => fromMinor(minor));
  const [seenMinor, setSeenMinor] = useState(minor);
  // O'zimiz yuborgan oxirgi qiymat - tashqi o'zgarishni ajratish uchun.
  // Ref emas, state: render paytida ref o'qish mumkin emas.
  const [emitted, setEmitted] = useState(minor);

  if (minor !== seenMinor) {
    setSeenMinor(minor);
    if (minor !== emitted) {
      setEmitted(minor);
      setText(fromMinor(minor));
    }
  }

  const invalid = text.trim() !== "" && !isValidMoneyInput(text);

  return (
    <Input
      id={id}
      value={text}
      inputMode="decimal"
      disabled={disabled}
      aria-invalid={invalid}
      aria-label={label}
      placeholder={placeholder}
      className={cn("tabular text-end", className)}
      onChange={(event) => {
        const raw = event.target.value;
        setText(raw);

        if (raw.trim() === "") {
          setEmitted(0);
          onChange(0);
          return;
        }
        if (isValidMoneyInput(raw)) {
          const parsed = toMinor(raw);
          setEmitted(parsed);
          onChange(parsed);
        }
      }}
    />
  );
}
