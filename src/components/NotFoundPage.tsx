import { Link } from "react-router";
import { useStore } from "../store/AppStore";
import { Corners } from "./ui";
import { Logo } from "./Logo";

export function NotFoundPage({ title = "Page not found", message = "We couldn't find what you were looking for.", code = "404" }: { title?: string; message?: string; code?: string }) {
  const { currentUser } = useStore();
  const home = !currentUser ? "/login" : currentUser.role === "admin" ? "/admin/catalog" : "/projects";
  return (
    <div className="bp-grid flex min-h-dvh items-center justify-center px-4">
      <div className="relative w-full max-w-md rounded-[3px] border border-steel/40 bg-white p-8 text-center shadow-float">
        <Corners size={9} />
        <Logo className="justify-center" />
        <p className="mt-8 text-[44px] font-semibold tracking-tight text-bluegray tnum">{code}</p>
        <h1 className="mt-1 text-lg font-semibold text-navy">{title}</h1>
        <p className="mt-1 text-sm text-muted">{message}</p>
        <Link to={home} className="mt-6 inline-flex h-10 items-center rounded-lg bg-navy px-4 text-sm font-medium text-white hover:bg-steel">
          Go to {currentUser ? (currentUser.role === "admin" ? "the catalog" : "my projects") : "sign in"}
        </Link>
      </div>
    </div>
  );
}
