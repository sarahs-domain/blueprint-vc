import type { ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { FlaskConical, LayoutGrid, LogOut, RotateCcw, ShieldCheck } from "lucide-react";
import { useStore } from "../store/AppStore";
import { initials } from "../lib/format";
import { Logo } from "./Logo";
import { Badge, Menu, MenuItem, Switch, cx, useToast } from "./ui";

export function UserMenu() {
  const { currentUser, signOut, settings, setSetting, resetDemo, mode } = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  if (!currentUser) return null;
  return (
    <Menu
      className="w-72"
      trigger={(p) => (
        // The label starts with the visible initials so voice control ("click D C") finds it (WCAG 2.5.3).
        <button {...p} type="button" aria-label={`${initials(currentUser.name)}: Account menu`} className="flex items-center gap-2 rounded-full p-0.5 pr-0.5 transition hover:ring-4 hover:ring-mist">
          <span className="grid size-8 place-items-center rounded-full bg-steel text-[12px] font-semibold text-white">{initials(currentUser.name)}</span>
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="px-2.5 pt-1.5 pb-2.5">
            <p className="text-sm font-semibold text-navy">{currentUser.name}</p>
            <p className="truncate text-[13px] text-muted">{currentUser.email}</p>
            <Badge tone={currentUser.role === "admin" ? "info" : "neutral"} className="mt-2">
              {currentUser.role === "admin" ? <ShieldCheck className="size-3" aria-hidden /> : null}
              {currentUser.role === "admin" ? "Administrator" : "Member"}
            </Badge>
          </div>
          <div className="mx-1 border-t border-line" />
          <div className="px-2.5 pt-2.5 pb-1">
            <p className="label-caps flex items-center gap-1.5">
              <FlaskConical className="size-3" aria-hidden /> {mode === "mock" ? "Prototype controls" : "Test controls"}
            </p>
            <div className="mt-2.5 flex items-center justify-between gap-3 text-[13px] text-ink">
              Simulate save failures
              <Switch label="Simulate save failures" checked={settings.failSave} onChange={(v) => setSetting("failSave", v)} />
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 text-[13px] text-ink">
              Simulate AI failures
              <Switch label="Simulate AI failures" checked={settings.failAi} onChange={(v) => setSetting("failAi", v)} />
            </div>
          </div>
          {mode === "mock" && (
          <MenuItem
            icon={<RotateCcw className="size-4" />}
            onClick={() => {
              close();
              resetDemo();
              toast.push({ tone: "info", title: "Demo data reset" });
            }}
          >
            Reset demo data
          </MenuItem>
          )}
          <div className="mx-1 my-1 border-t border-line" />
          <MenuItem
            icon={<LogOut className="size-4" />}
            onClick={() => {
              close();
              navigate("/login", { replace: true });
              signOut();
            }}
          >
            Sign out
          </MenuItem>
        </>
      )}
    </Menu>
  );
}

export function TopBar({ children, right, className, tone = "solid" }: { children?: ReactNode; right?: ReactNode; className?: string; tone?: "solid" | "glass" | "dark" }) {
  return (
    <header
      className={cx(
        "sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b px-3 backdrop-blur sm:px-5",
        tone === "solid" && "border-line bg-white/90",
        tone === "glass" && "border-white/60 bg-white/55",
        tone === "dark" && "border-mist/10 bg-[#182c3e]/85",
        className,
      )}
    >
      {children}
      <div className="ml-auto flex items-center gap-2">
        {right}
        <UserMenu />
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { currentUser } = useStore();
  const home = currentUser?.role === "admin" ? "/admin/catalog" : "/projects";
  const nav =
    currentUser?.role === "admin"
      ? [{ to: "/admin/catalog", label: "Catalog", icon: ShieldCheck }]
      : [{ to: "/projects", label: "My projects", icon: LayoutGrid }];
  const admin = currentUser?.role === "admin";
  return (
    <div className={cx("flex min-h-dvh flex-col", admin ? "bp-cyanotype" : "bp-ambient")}>
      <TopBar tone={admin ? "dark" : "glass"}>
        <Link to={home} aria-label="Blueprint home" className="mr-2 rounded-lg">
          <Logo light={admin} />
        </Link>
        <nav className="flex items-center gap-1" aria-label="Main">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) =>
                cx(
                  "hidden items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors sm:flex",
                  admin
                    ? isActive
                      ? "bg-mist/12 text-white"
                      : "text-bluegray hover:text-white"
                    : isActive
                      ? "bg-white/70 text-navy"
                      : "text-muted hover:text-navy",
                )
              }
            >
              <n.icon className="size-4" aria-hidden />
              {n.label}
            </NavLink>
          ))}
        </nav>
      </TopBar>
      <main className="flex-1">{children}</main>
    </div>
  );
}
