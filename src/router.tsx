import { createBrowserRouter, Navigate, Outlet, useLocation } from "react-router";
import { useStore } from "./store/AppStore";
import type { Role } from "./types";
import AuthPage from "./features/auth/AuthPage";
import ProjectsPage from "./features/projects/ProjectsPage";
import EditorPage from "./features/editor/EditorPage";
import AnalysisPage from "./features/analysis/AnalysisPage";
import CatalogAdminPage from "./features/admin/CatalogAdminPage";
import { NotFoundPage } from "./components/NotFoundPage";

const homeFor = (role: Role) => (role === "admin" ? "/admin/catalog" : "/projects");

function RequireRole({ role }: { role: Role }) {
  const { currentUser } = useStore();
  const location = useLocation();
  if (!currentUser) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (currentUser.role !== role) {
    if (role === "admin")
      return <NotFoundPage code="403" title="Administrators only" message="You don't have permission to manage the furniture catalog." />;
    return <Navigate to={homeFor(currentUser.role)} replace />;
  }
  return <Outlet />;
}

function Home() {
  const { currentUser } = useStore();
  return <Navigate to={currentUser ? homeFor(currentUser.role) : "/login"} replace />;
}

export const router = createBrowserRouter([
  { path: "/", element: <Home /> },
  { path: "/login", element: <AuthPage /> },
  {
    element: <RequireRole role="user" />,
    children: [
      { path: "/projects", element: <ProjectsPage /> },
      { path: "/projects/:projectId/edit", element: <EditorPage /> },
      { path: "/projects/:projectId/analysis", element: <AnalysisPage /> },
    ],
  },
  {
    element: <RequireRole role="admin" />,
    children: [{ path: "/admin/catalog", element: <CatalogAdminPage /> }],
  },
  { path: "*", element: <NotFoundPage /> },
]);
