import { cx } from "./ui";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={cx("size-7", className)} aria-hidden>
      <rect x="0.5" y="0.5" width="27" height="27" rx="7" fill="#20384E" />
      <path d="M7 7h14v14H7z" fill="none" stroke="#DCE7EE" strokeWidth="1.6" />
      <path d="M7 15h6v6M17 7v5h4" fill="none" stroke="#A4BAC9" strokeWidth="1.6" />
      <rect x="5.5" y="5.5" width="3" height="3" fill="#F8FAFC" />
      <rect x="19.5" y="19.5" width="3" height="3" fill="#F8FAFC" />
    </svg>
  );
}

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      {!compact && <span className="text-[17px] font-semibold tracking-[-0.01em] text-navy">blueprint</span>}
    </span>
  );
}
