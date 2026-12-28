import { createBrowserRouter, Navigate, Outlet, useLocation } from "react-router";
import { useStore } from "./store/AppStore";
import type { Role } from "./types";
import AuthPage from "./features/auth/AuthPage";
import ProjectsPage from "./features/projects/ProjectsPage";
import EditorPage from "./features/editor/EditorPage";
import AnalysisPage from "./features/analysis/AnalysisPage";
import CatalogAdminPage from "./features/admin/CatalogAdminPage";
import { NotFoundPage } from "./components/NotFoundPage";
import { Spinner } from "./components/ui";

const homeFor = (role: Role) => (role === "admin" ? "/admin/catalog" : "/projects");

/** Shown while the session is restored (live mode), so guards don't redirect too early. */
function Loading() {
  return (
    <div className="bp-ambient grid min-h-dvh place-items-center text-steel" role="status" aria-label="Loading">
      <Spinner className="size-6" />
    </div>
  );
}

function WhenReady({ children }: { children: React.ReactNode }) {
  return useStore().ready ? children : <Loading />;
}

function RequireRole({ allow }: { allow: Role }) {
  const { currentUser, ready } = useStore();
  const location = useLocation();
  if (!ready) return <Loading />;
  if (!currentUser) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (currentUser.role !== allow) {
    if (allow === "admin")
      return <NotFoundPage code="403" title="Administrators only" message="You don't have permission to manage the furniture catalog." />;
    return <Navigate to={homeFor(currentUser.role)} replace />;
  }
  return <Outlet />;
}

function Home() {
  const { currentUser, ready } = useStore();
  if (!ready) return <Loading />;
  return <Navigate to={currentUser ? homeFor(currentUser.role) : "/login"} replace />;
}

export const router = createBrowserRouter([
  { path: "/", element: <Home /> },
  { path: "/login", element: <WhenReady><AuthPage /></WhenReady> },
  {
    element: <RequireRole allow="user" />,
    children: [
      { path: "/projects", element: <ProjectsPage /> },
      { path: "/projects/:projectId/edit", element: <EditorPage /> },
      { path: "/projects/:projectId/analysis", element: <AnalysisPage /> },
    ],
  },
  {
    element: <RequireRole allow="admin" />,
    children: [{ path: "/admin/catalog", element: <CatalogAdminPage /> }],
  },
  { path: "*", element: <NotFoundPage /> },
]);
