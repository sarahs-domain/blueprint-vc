import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useSearchParams } from "react-router";
import { ArrowRight, Eye, EyeOff, Maximize2, Ruler, TriangleAlert, Copy } from "lucide-react";
import { useStore } from "../../store/AppStore";
import { Button, Corners, Field, Segmented, TextInput } from "../../components/ui";
import { Logo } from "../../components/Logo";
import { BlueprintBackdrop } from "./BlueprintBackdrop";
import { validateEmail, validateName, validatePassword } from "../../lib/validation";
import { DEMO_PASSWORD_HINT } from "../../data/seed";

type Mode = "signin" | "register";

export default function AuthPage() {
  const { currentUser, signIn, register, mode: storeMode } = useStore();
  const [params, setParams] = useSearchParams();
  const mode: Mode = params.get("mode") === "register" ? "register" : "signin";
  const location = useLocation();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (currentUser) {
    // Only return to the requested page if it belongs to this role's area
    // (a previous user's page must not leak into the next session).
    const from = (location.state as { from?: string } | null)?.from;
    const area = currentUser.role === "admin" ? "/admin" : "/projects";
    return <Navigate to={from?.startsWith(area) ? from : area === "/admin" ? "/admin/catalog" : "/projects"} replace />;
  }

  const setMode = (m: Mode) => {
    setErrors({});
    setFormError(null);
    setParams(m === "register" ? { mode: "register" } : {}, { replace: true });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next = {
      name: mode === "register" ? validateName(name, "Name") : null,
      email: validateEmail(email),
      password: validatePassword(password),
    };
    setErrors(next);
    setFormError(null);
    if (Object.values(next).some(Boolean)) return;
    setBusy(true);
    const res = mode === "register" ? await register(name, email, password) : await signIn(email, password);
    // On success the live store finishes loading your data, then this page redirects; stay busy until then.
    if (!res.ok || storeMode === "mock") setBusy(false);
    if (!res.ok) setFormError(res.error);
  };

  const fillDemo = (demoEmail: string) => {
    setMode("signin");
    setEmail(demoEmail);
    setPassword("demo-password");
  };

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10 sm:px-8">
      <BlueprintBackdrop />

      <div className="relative z-10 grid w-full max-w-5xl items-center gap-12 lg:grid-cols-[1fr_440px]">
        {/* Hero */}
        <section className="relative hidden lg:block">
          <div aria-hidden className="absolute -inset-x-16 -inset-y-14 -z-10 bg-[radial-gradient(closest-side,rgb(248_250_252/0.97),rgb(248_250_252/0.85)_55%,transparent)]" />
          <p className="label-caps mb-4 text-steel">Interior space planner</p>
          <h1 className="text-[52px] leading-[1.02] font-semibold tracking-[-0.03em] text-navy">
            Plan your space.
            <br />
            <span className="text-steel">Measure twice,</span>
            <br />
            move once.
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-muted">
            Lay out furniture on a true-to-scale floor plan, catch overlaps before they happen, and compare layouts
            side by side.
          </p>
          <ul className="mt-8 flex flex-col gap-3 text-sm text-navy">
            {[
              { icon: Ruler, text: "Real-world dimensions, down to the centimetre" },
              { icon: TriangleAlert, text: "Instant overlap and out-of-bounds alerts" },
              { icon: Copy, text: "Duplicate projects to compare alternatives" },
            ].map(({ icon: I, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="relative grid size-8 place-items-center rounded-md border border-line bg-white/80">
                  <I className="size-4 text-steel" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </section>

        {/* Card */}
        <section className="relative mx-auto w-full max-w-[440px]">
          <div className="pointer-events-none absolute -top-6 left-0 hidden items-center gap-2 text-[10px] font-semibold tracking-[0.18em] text-steel/80 sm:flex">
            <Maximize2 className="size-3" aria-hidden /> 440 × AUTO
          </div>
          <div className="relative rounded-[3px] border border-steel/40 bg-white/95 p-7 shadow-float backdrop-blur-sm sm:p-9">
            <Corners size={9} />
            <Logo />
            <h2 className="mt-7 text-[26px] leading-tight font-semibold tracking-[-0.02em] text-navy">
              {mode === "signin" ? "Welcome back" : "Create your account"}
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              {mode === "signin" ? "Sign in to continue planning your rooms." : "Start planning your space in under a minute."}
            </p>

            <Segmented<Mode>
              className="mt-6"
              label="Choose sign in or register"
              value={mode}
              onChange={setMode}
              options={[
                { value: "signin", label: "Sign in" },
                { value: "register", label: "Create account" },
              ]}
            />

            <form noValidate onSubmit={submit} className="mt-6 flex flex-col gap-4">
              {mode === "register" && (
                <Field label="Name" htmlFor="name" error={errors.name} required>
                  <TextInput
                    id="name"
                    autoComplete="name"
                    placeholder="How should we greet you?"
                    value={name}
                    maxLength={150}
                    invalid={!!errors.name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </Field>
              )}
              <Field label="Email" htmlFor="email" error={errors.email} required>
                <TextInput
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={email}
                  invalid={!!errors.email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <Field
                label="Password"
                htmlFor="password"
                error={errors.password}
                hint={mode === "register" ? "At least 8 characters." : undefined}
                required
              >
                <div className="relative">
                  <TextInput
                    id="password"
                    type={showPw ? "text" : "password"}
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    placeholder={mode === "signin" ? "Enter your password" : "Create a password"}
                    value={password}
                    invalid={!!errors.password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    aria-label={showPw ? "Hide password" : "Show password"}
                    className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted hover:bg-mist/60 hover:text-navy"
                  >
                    {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Field>

              {formError && (
                <p role="alert" className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger-soft px-3 py-2.5 text-[13px] text-danger">
                  <TriangleAlert className="mt-px size-4 shrink-0" aria-hidden />
                  {formError}
                </p>
              )}

              <Button type="submit" variant="primary" size="lg" loading={busy} className="mt-1 w-full">
                {mode === "signin" ? "Sign in" : "Create account"}
                {!busy && <ArrowRight className="size-4" aria-hidden />}
              </Button>
            </form>

            <p className="mt-5 text-center text-[13px] text-muted">
              {mode === "signin" ? "New to Blueprint? " : "Already have an account? "}
              <button type="button" onClick={() => setMode(mode === "signin" ? "register" : "signin")} className="font-semibold text-steel underline-offset-2 hover:underline">
                {mode === "signin" ? "Create an account" : "Sign in"}
              </button>
            </p>
          </div>

          {/* Prototype helper: the demo accounts exist only in the mock store */}
          {storeMode === "mock" && (
          <div className="mt-4 rounded-lg border border-dashed border-bluegray bg-white/80 px-4 py-3 text-[12.5px] text-muted backdrop-blur-sm">
            <p className="label-caps mb-1.5">Prototype demo accounts</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <button type="button" onClick={() => fillDemo("dana@demo.test")} className="font-medium text-steel hover:underline">
                dana@demo.test <span className="text-muted">(user)</span>
              </button>
              <button type="button" onClick={() => fillDemo("admin@demo.test")} className="font-medium text-steel hover:underline">
                admin@demo.test <span className="text-muted">(admin)</span>
              </button>
            </div>
            <p className="mt-1">Password: {DEMO_PASSWORD_HINT}.</p>
          </div>
          )}
        </section>
      </div>
    </div>
  );
}
