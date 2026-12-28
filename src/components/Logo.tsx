import { cx } from "./ui";

export function LogoMark({ className, light }: { className?: string; light?: boolean }) {
  return (
    <svg viewBox="0 0 28 28" className={cx("size-7", className)} aria-hidden>
      <rect
        x="0.5"
        y="0.5"
        width="27"
        height="27"
        rx="7"
        fill={light ? "rgb(220 231 238 / 0.08)" : "#20384E"}
        stroke={light ? "#DCE7EE" : "none"}
        strokeOpacity={0.55}
      />
      <path d="M7 7h14v14H7z" fill="none" stroke="#DCE7EE" strokeWidth="1.6" />
      <path d="M7 15h6v6M17 7v5h4" fill="none" stroke="#A4BAC9" strokeWidth="1.6" />
      <rect x="5.5" y="5.5" width="3" height="3" fill={light ? "#DCE7EE" : "#F8FAFC"} />
      <rect x="19.5" y="19.5" width="3" height="3" fill={light ? "#DCE7EE" : "#F8FAFC"} />
    </svg>
  );
}

/** Wordmark: italic display serif with a full stop — "blueprint." */
export function Wordmark({ light, className }: { light?: boolean; className?: string }) {
  return (
    <span
      className={cx("font-display text-[25px] leading-none tracking-[-0.01em] italic", light ? "text-white" : "text-navy", className)}
      style={{ fontFamily: "var(--font-display)" }}
    >
      blueprint<span className={light ? "text-bluegray" : "text-steel"}>.</span>
    </span>
  );
}

export function Logo({ className, compact, light }: { className?: string; compact?: boolean; light?: boolean }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)} aria-label="blueprint">
      <LogoMark light={light} />
      {!compact && <Wordmark light={light} className="-mb-0.5" />}
    </span>
  );
}
