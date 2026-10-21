import type { ReactNode } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { ToastProvider } from "./components/ui";
import { useUser } from "./data/store";
import type { Role } from "./data/types";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import SignUp from "./pages/SignUp";
import Verify from "./pages/Verify";
import SmeApp from "./pages/sme/SmeApp";
import DriverApp from "./pages/driver/DriverApp";
import PortApp from "./pages/port/PortApp";
import AdminApp from "./pages/admin/AdminApp";

export const HOME: Record<Role, string> = { sme: "/sme", driver: "/driver", port: "/port", admin: "/admin" };

function Guard({ role, children }: { role: Role; children: ReactNode }) {
  const user = useUser();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={HOME[user.role]} replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ToastProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/verify" element={<Verify />} />
          <Route path="/verify/:code" element={<Verify />} />
          <Route path="/sme/*" element={<Guard role="sme"><SmeApp /></Guard>} />
          <Route path="/driver/*" element={<Guard role="driver"><DriverApp /></Guard>} />
          <Route path="/port/*" element={<Guard role="port"><PortApp /></Guard>} />
          <Route path="/admin/*" element={<Guard role="admin"><AdminApp /></Guard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </ToastProvider>
  );
}
