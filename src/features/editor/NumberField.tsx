import { useEffect, useRef, useState } from "react";
import { Field, TextInput } from "../../components/ui";
import { parseNumber } from "../../lib/validation";
import { roundMm } from "../../lib/geometry";

/** Numeric input that validates on Enter/blur and reverts on Escape. */
export function NumberField({
  id,
  label,
  value,
  onCommit,
  min,
  max,
  unit = "m",
  decimals = 2,
  hint,
  requirePositive,
}: {
  id: string;
  label: string;
  value: number;
  onCommit: (v: number) => void;
  min: number;
  max: number;
  unit?: string;
  decimals?: number;
  hint?: string;
  requirePositive?: boolean;
}) {
  const [text, setText] = useState(value.toFixed(decimals));
  const [error, setError] = useState<string | null>(null);
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) {
      setText(value.toFixed(decimals));
      setError(null);
    }
  }, [value, decimals]);

  const commit = () => {
    const n = parseNumber(text);
    let err: string | null = null;
    if (text.trim() === "") err = `${label} is required.`;
    else if (n === null) err = `${label} must be a number.`;
    else if (requirePositive && n <= 0) err = `${label} must be greater than zero.`;
    else if (n < min || n > max) err = `Use a value between ${min} and ${max} ${unit}.`;
    if (err || n === null) {
      setError(err);
      return false;
    }
    setError(null);
    const v = roundMm(n);
    if (Math.abs(v - value) > 1e-9) onCommit(v);
    setText(v.toFixed(decimals));
    return true;
  };

  return (
    <Field label={label} htmlFor={id} error={error} hint={hint}>
      <TextInput
        id={id}
        inputMode="decimal"
        value={text}
        suffix={unit}
        invalid={!!error}
        className="h-9"
        onFocus={(e) => {
          focused.current = true;
          e.currentTarget.select();
        }}
        onBlur={() => {
          focused.current = false;
          commit();
        }}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            if (commit()) e.currentTarget.blur();
          } else if (e.key === "Escape") {
            setText(value.toFixed(decimals));
            setError(null);
            e.currentTarget.blur();
          }
        }}
      />
    </Field>
  );
}
