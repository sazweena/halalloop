import { useEffect, type ReactNode } from "react";
import { HashRouter, Navigate, useLocation, Route, Routes, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ToastProvider } from "./components/ui";
import { demoLogin, useUser } from "./data/store";
import type { Role } from "./data/types";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import SignUp from "./pages/SignUp";
import Verify from "./pages/Verify";
import SmeApp from "./pages/sme/SmeApp";
import DriverApp from "./pages/driver/DriverApp";
import PortApp from "./pages/port/PortApp";
import AdminApp from "./pages/admin/AdminApp";

export const HOME: Record<Role, string> = { sme: "/sme", driver: "/driver", port: "/port", admin: "/ops" };

function Guard({ role, children }: { role: Role; children: ReactNode }) {
  const user = useUser();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={HOME[user.role]} replace />;
  return <>{children}</>;
}

/** #/demo/sme, #/demo/ops, #/demo/driver, #/demo/port: sign in to a demo account in one click. */
function DemoEntry() {
  const { role } = useParams();
  const [params] = useSearchParams();
  const to = params.get("to");
  const nav = useNavigate();
  useEffect(() => {
    const r = role === "ops" ? "admin" : role;
    const u = r === "sme" || r === "admin" || r === "driver" || r === "port" ? demoLogin(r) : null;
    const target = u && to && to.startsWith(HOME[u.role]) ? to : u ? HOME[u.role] : "/";
    nav(target, { replace: true });
  }, [role, to, nav]);
  return null;
}

/** New page = start at the top (the hash router doesn't do this by itself). */
function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <ToastProvider>
      <HashRouter>
        <ScrollTop />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/verify" element={<Verify />} />
          <Route path="/verify/:code" element={<Verify />} />
          <Route path="/sme/*" element={<Guard role="sme"><SmeApp /></Guard>} />
          <Route path="/driver/*" element={<Guard role="driver"><DriverApp /></Guard>} />
          <Route path="/port/*" element={<Guard role="port"><PortApp /></Guard>} />
          <Route path="/ops/*" element={<Guard role="admin"><AdminApp /></Guard>} />
          <Route path="/admin/*" element={<Navigate to="/ops" replace />} />
          <Route path="/demo/:role" element={<DemoEntry />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </ToastProvider>
  );
}
