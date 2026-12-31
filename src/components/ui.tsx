import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/* ---------- Buttons ---------- */

type Variant = "primary" | "secondary" | "ghost" | "danger" | "subtle";
const variants: Record<Variant, string> = {
  primary: "bg-navy text-white hover:bg-steel shadow-sm",
  secondary: "bg-white text-navy border border-line hover:border-bluegray hover:bg-paper shadow-[0_1px_0_rgb(32_56_78/0.04)]",
  ghost: "text-steel hover:bg-mist/60 hover:text-navy",
  subtle: "bg-mist/60 text-navy hover:bg-mist",
  danger: "bg-danger text-white hover:bg-danger/90 shadow-sm",
};

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; loading?: boolean }
>(function Button({ variant = "secondary", size = "md", className, loading, children, disabled, ...p }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled || loading}
      className={cx(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-45",
        size === "sm" && "h-8 px-3 text-[13px]",
        size === "md" && "h-10 px-4 text-sm",
        size === "lg" && "h-11 px-5 text-[15px]",
        variants[variant],
        className,
      )}
      {...p}
    >
      {loading && <Spinner className="size-4" />}
      {children}
    </button>
  );
});

export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean; size?: "sm" | "md" }
>(function IconButton({ label, active, size = "md", className, children, ...p }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-lg text-steel transition-colors hover:bg-mist/70 hover:text-navy disabled:pointer-events-none disabled:opacity-35",
        size === "md" ? "size-9" : "size-8",
        active && "bg-mist text-navy",
        className,
      )}
      {...p}
    >
      {children}
    </button>
  );
});

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cx("animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/* ---------- Corner handles: Blueprint's signature motif ---------- */

export function Corners({ className, size = 7 }: { className?: string; size?: number }) {
  const s = { width: size, height: size };
  const o = -Math.ceil(size / 2);
  const base = "absolute border border-steel bg-white";
  return (
    <span aria-hidden className={cx("pointer-events-none absolute inset-0", className)}>
      <span className={base} style={{ ...s, left: o, top: o }} />
      <span className={base} style={{ ...s, right: o, top: o }} />
      <span className={base} style={{ ...s, left: o, bottom: o }} />
      <span className={base} style={{ ...s, right: o, bottom: o }} />
    </span>
  );
}

/* ---------- Form fields ---------- */

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
  className,
  required,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  htmlFor: string;
  className?: string;
  required?: boolean;
}) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[13px] font-medium text-navy">
        {label}
        {required && <span className="ml-0.5 text-danger" aria-hidden>*</span>}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="flex items-start gap-1.5 text-[12.5px] text-danger" role="alert">
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-[12.5px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export const TextInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean; suffix?: ReactNode; leading?: ReactNode }
>(function TextInput({ invalid, suffix, leading, className, id, ...p }, ref) {
  return (
    <div
      className={cx(
        "flex h-10 items-center rounded-lg border bg-white transition-colors focus-within:ring-3",
        invalid
          ? "border-danger focus-within:ring-danger/15"
          : "border-line hover:border-bluegray focus-within:border-steel focus-within:ring-steel/15",
        className,
      )}
    >
      {leading && <span className="pl-3 text-muted">{leading}</span>}
      <input
        ref={ref}
        id={id}
        aria-invalid={invalid || undefined}
        aria-describedby={id ? (invalid ? `${id}-error` : `${id}-hint`) : undefined}
        className="h-full w-full min-w-0 bg-transparent px-3 text-sm text-ink outline-none placeholder:text-muted/60"
        {...p}
      />
      {suffix && <span className="pr-3 text-[13px] text-muted">{suffix}</span>}
    </div>
  );
});

export function Select({
  id,
  value,
  onChange,
  options,
  className,
  invalid,
  "aria-label": ariaLabel,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
  invalid?: boolean;
  "aria-label"?: string;
}) {
  return (
    <select
      id={id}
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cx(
        "h-10 rounded-lg border bg-white px-3 pr-8 text-sm text-ink outline-none transition-colors focus:ring-3 focus:ring-steel/15",
        invalid ? "border-danger" : "border-line hover:border-bluegray focus:border-steel",
        className,
      )}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  className,
  dark,
}: {
  value: T;
  options: { value: T; label: ReactNode; title?: string }[];
  onChange: (v: T) => void;
  label: string;
  className?: string;
  dark?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cx("grid gap-1 rounded-lg p-1", dark ? "bg-mist/12" : "bg-mist/60", className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={cx(
            "h-8 rounded-md text-[13px] font-medium transition-colors tnum",
            o.value === value ? "bg-white text-navy shadow-sm" : dark ? "text-mist hover:text-white" : "text-muted hover:text-navy",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id?: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx("relative h-5 w-9 shrink-0 rounded-full transition-colors", checked ? "bg-steel" : "bg-bluegray/60")}
    >
      <span className={cx("absolute top-0.5 size-4 rounded-full bg-white shadow transition-all", checked ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

/* ---------- Badges ---------- */

type Tone = "neutral" | "ok" | "danger" | "info" | "amber";
const tones: Record<Tone, string> = {
  neutral: "bg-mist/70 text-steel",
  ok: "bg-ok-soft text-ok",
  danger: "bg-danger-soft text-danger",
  info: "bg-mist text-navy",
  amber: "bg-amber-soft text-amber",
};
export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium whitespace-nowrap", tones[tone], className)}>
      {children}
    </span>
  );
}

/* ---------- Dialog ---------- */

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // Callers usually pass a new onClose on every render. Read it through a ref so the
  // effect below runs only when the dialog opens; re-running it would move focus back
  // to the first field on every keystroke.
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => {
      // Don't take focus back if the person already clicked or tapped into the dialog.
      if (ref.current?.contains(document.activeElement)) return;
      const el = ref.current?.querySelector<HTMLElement>("[data-autofocus], input, select, textarea, button:not([data-close])");
      el?.focus();
    }, 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
      if (e.key === "Tab" && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>("button, input, select, textarea, a[href]");
        if (!f.length) return;
        const first = f[0]!, last = f[f.length - 1]!;
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      {/* Backdrop click is a mouse shortcut; keyboard users close with Escape (handled above). */}
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div className="anim-fade absolute inset-0 bg-navy/30 backdrop-blur-[2px]" aria-hidden onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cx(
          "anim-pop relative w-full rounded-t-2xl border border-line bg-white shadow-float sm:rounded-xl",
          size === "sm" ? "sm:max-w-md" : "sm:max-w-lg",
        )}
      >
        <Corners className="hidden sm:block" />
        <div className="flex items-start justify-between gap-4 px-6 pt-5">
          <div>
            <h2 id={titleId} className="text-[17px] font-semibold text-navy">{title}</h2>
            {description && <p className="mt-1 text-sm text-muted">{description}</p>}
          </div>
          <IconButton label="Close" size="sm" onClick={onClose} data-close className="-mr-2 -mt-1">
            <X className="size-4" />
          </IconButton>
        </div>
        {children && <div className="px-6 pt-5">{children}</div>}
        {footer && <div className="mt-6 flex flex-col-reverse gap-2 border-t border-line bg-paper/60 px-6 py-4 sm:flex-row sm:justify-end sm:rounded-b-xl">{footer}</div>}
        {!footer && <div className="pb-6" />}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Dropdown menu ---------- */

export function Menu({
  trigger,
  children,
  align = "right",
  className,
}: {
  trigger: (props: { onClick: () => void; "aria-expanded": boolean; "aria-haspopup": "menu" }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      {trigger({ onClick: () => setOpen((o) => !o), "aria-expanded": open, "aria-haspopup": "menu" })}
      {open && (
        <div
          role="menu"
          className={cx(
            "anim-pop absolute top-full z-40 mt-2 min-w-52 rounded-xl border border-line bg-white p-1.5 shadow-float",
            align === "right" ? "right-0" : "left-0",
            className,
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({
  icon,
  children,
  onClick,
  danger,
}: {
  icon?: ReactNode;
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cx(
        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
        danger ? "text-danger hover:bg-danger-soft" : "text-ink hover:bg-mist/60",
      )}
    >
      {icon && <span className={cx("size-4 shrink-0", danger ? "text-danger" : "text-steel")}>{icon}</span>}
      {children}
    </button>
  );
}

/* ---------- Toasts ---------- */

interface Toast {
  id: number;
  tone: "ok" | "danger" | "info";
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
}
const ToastCtx = createContext<{ push: (t: Omit<Toast, "id">) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setToasts((ts) => [...ts.slice(-2), { ...t, id }]);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), t.tone === "danger" ? 7000 : 3800);
  }, []);
  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      {createPortal(
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3 sm:inset-x-auto sm:top-auto sm:right-5 sm:bottom-5 sm:items-end">
          {toasts.map((t) => (
            <div
              key={t.id}
              role={t.tone === "danger" ? "alert" : "status"}
              className="anim-pop pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-white p-3.5 pr-4 shadow-float"
            >
              {t.tone === "ok" && <CircleCheck className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden />}
              {t.tone === "danger" && <CircleAlert className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />}
              {t.tone === "info" && <Info className="mt-0.5 size-5 shrink-0 text-steel" aria-hidden />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-navy">{t.title}</p>
                {t.description && <p className="mt-0.5 text-[13px] text-muted">{t.description}</p>}
                {t.action && (
                  <button type="button" onClick={t.action.onClick} className="mt-1.5 text-[13px] font-semibold text-steel underline-offset-2 hover:underline">
                    {t.action.label}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const v = useContext(ToastCtx);
  if (!v) throw new Error("useToast outside ToastProvider");
  return v;
}

/* ---------- Bottom sheet (mobile panels) ---------- */

export function Sheet({
  open,
  onClose,
  title,
  children,
  modal = true,
  maxHeight = "72dvh",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  modal?: boolean;
  maxHeight?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });
  // A modal sheet acts like a dialog: focus moves in, Escape closes it, focus returns afterwards.
  // A non-modal sheet (properties beside the canvas) leaves focus where the person is working.
  useEffect(() => {
    if (!open || !modal) return;
    const prev = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => {
      if (ref.current?.contains(document.activeElement)) return;
      ref.current?.querySelector<HTMLElement>("input, select, textarea, button")?.focus();
    }, 20);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open, modal]);

  if (!open) return null;
  return (
    <div className={cx("fixed inset-0 z-40 flex flex-col justify-end lg:hidden", !modal && "pointer-events-none")}>
      {/* Backdrop click is a mouse shortcut; keyboard users use the sheet.s close button. */}
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      {modal && <div className="anim-fade absolute inset-0 bg-navy/25" aria-hidden onClick={onClose} />}
      <section
        ref={ref}
        data-sheet
        role={modal ? "dialog" : undefined}
        aria-modal={modal || undefined}
        aria-label={title}
        style={{ maxHeight }}
        className="anim-sheet pointer-events-auto relative flex flex-col rounded-t-2xl border-t border-line bg-white shadow-float"
      >
        <div className="flex items-center justify-between px-4 pt-2 pb-1">
          <span className="mx-auto mb-1 block h-1 w-10 rounded-full bg-bluegray/70" aria-hidden />
        </div>
        <div className="flex items-center justify-between border-b border-line px-4 pb-2.5">
          <h2 className="text-[15px] font-semibold text-navy">{title}</h2>
          <IconButton label={`Close ${title.toLowerCase()}`} size="sm" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">{children}</div>
      </section>
    </div>
  );
}
