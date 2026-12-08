"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { decimal, normalizeDecimal } from "@carteira/valuation/decimal";
import { editableNumber } from "@/lib/format";

export function RateField({
  label,
  value,
  onChange,
  disabled,
  placeholder = "Informar",
  hint,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  placeholder?: string;
  hint?: string;
}) {
  const [text, setText] = useState(
    value == null ? "" : editableNumber(decimal(value).times(100).toFixed()),
  );
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    const current = normalizeDecimal(text);
    const ratio = current == null ? null : decimal(current).div(100).toFixed();
    if (ratio !== value)
      setText(value == null ? "" : editableNumber(decimal(value).times(100).toFixed()));
  }, [value]);
  const invalid = text !== "" && normalizeDecimal(text) == null;
  const parsedText = normalizeDecimal(text);
  const display =
    editing || parsedText == null ? text : decimal(parsedText).toFixed(2).replace(".", ",");
  return (
    <div className="rate-row">
      <label>
        <span>{label}</span>
        <div className="percent-input">
          <Input
            aria-label={label}
            inputMode="decimal"
            value={display}
            placeholder={placeholder}
            disabled={disabled}
            aria-invalid={invalid}
            onFocus={() => setEditing(true)}
            onBlur={() => setEditing(false)}
            onChange={(event) => {
              const next = event.target.value;
              setText(next);
              const parsed = normalizeDecimal(next);
              onChange(parsed == null ? null : decimal(parsed).div(100).toFixed());
            }}
          />
          <span>%</span>
        </div>
      </label>
      {hint && <p>{hint}</p>}
      {invalid && <p className="negative">Número inválido</p>}
    </div>
  );
}
