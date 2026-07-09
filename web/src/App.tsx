import { Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { Sidebar } from "./components/Sidebar";
import { PageTransition } from "./components/PageTransition";
import { ListPage } from "./pages/ListPage";
import { DetailPage } from "./pages/DetailPage";
import { NewPage } from "./pages/NewPage";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { clearToken, hasToken } from "./lib/api";
import { LogOut } from "lucide-react";

function Guard({ children }: { children: React.ReactNode }) {
  const loc = useLocation();
  if (!hasToken()) return <Navigate to="/login" state={{ from: loc }} replace />;
  return <>{children}</>;
}

function Shell({ children }: { children: React.ReactNode }) {
  const loc = useLocation();
  return (
    <div className="h-full flex flex-col bg-bg">
      <header className="app-header">
        <div className="brand-block">
          <span className="brand-mark" />
          <div>
            <div className="brand-name">Mini Agent Issue</div>
            <div className="brand-caption">Agent work ledger</div>
          </div>
        </div>
        <nav className="top-nav">
          <NavLink to="/" end className="nav-item" data-active={loc.pathname === "/" ? "true" : "false"}>
            Issues
          </NavLink>
          <NavLink to="/dashboard" className="nav-item" data-active={loc.pathname.startsWith("/dashboard") ? "true" : "false"}>
            Dashboard
          </NavLink>
        </nav>
        <div className="flex-1" />
        <button
          className="btn btn-ghost text-xs"
          onClick={() => { clearToken(); location.href = "/login"; }}
        >
          <LogOut size={13} /> Sign out
        </button>
      </header>
      <div className="flex-1 flex min-h-0 bg-bg-soft/60">
        <Sidebar />
        <main className="workspace-main">
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<Guard><Shell><ListPage /></Shell></Guard>} />
      <Route path="/dashboard" element={<Guard><Shell><DashboardPage /></Shell></Guard>} />
      <Route path="/new" element={<Guard><Shell><NewPage /></Shell></Guard>} />
      <Route path="/issues/:id" element={<Guard><Shell><DetailPage /></Shell></Guard>} />
    </Routes>
  );
}
