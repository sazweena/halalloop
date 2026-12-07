import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { Factory, LayoutDashboard, LogOut, RotateCcw, ScanLine, ShieldCheck, MoreHorizontal } from "lucide-react";
import { logout, resetDemo, useUser } from "../data/store";
import { VERIFIED_KEY } from "../data/passport";

export interface NavItem {
  to: string;
  icon: LucideIcon;
  label: string;
  short?: string;
  badge?: number;
  end?: boolean;
}

type View = "sme" | "admin";
const HOME: Record<View, string> = { sme: "/sme", admin: "/ops" };

/** App frame for both views: top bar with the role switch, sidebar (desktop) and tab bar (mobile). */
export function Shell({ view, nav, sect, children }: { view: View; nav: NavItem[]; sect?: string; children: ReactNode }) {
  const user = useUser();
  const go = useNavigate();
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!more) return;
    sheetRef.current?.querySelector("a")?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMore(false);
    const tap = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest(".sheet, .morebtn")) setMore(false); };
    document.addEventListener("keydown", key);
    document.addEventListener("mousedown", tap);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("mousedown", tap); };
  }, [more]);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  // Switching goes through #/demo so the sign-in happens before the next page's guard runs.
  const switchTo = (v: View) => go(`/demo/${v === "admin" ? "ops" : "sme"}`);
  const initials = (user?.name ?? "?").split(" ").map((w) => w[0]).slice(-2).join("").toUpperCase();

  return (
    <div>
      <header className="appbar">
        <Link to="/" className="brand" aria-label="HalalLoop home"><img src="./logo.png" alt="" /><span>HalalLoop</span></Link>
        <div className="roleswitch" role="tablist" aria-label="Choose who you are">
          <button role="tab" aria-selected={view === "sme"} className={view === "sme" ? "on" : ""} aria-label="Exporter view" onClick={() => switchTo("sme")}><Factory size={15} /><span className="lbl">Exporter</span></button>
          <button role="tab" aria-selected={view === "admin"} className={view === "admin" ? "on" : ""} aria-label="Operations view" onClick={() => switchTo("admin")}><LayoutDashboard size={15} /><span className="lbl">Operations</span></button>
          <button role="tab" aria-selected={false} aria-label="Buyer check" onClick={() => go("/verify")}><ScanLine size={15} /><span className="lbl">Buyer check</span></button>
        </div>
        <div className="right" ref={menuRef} style={{ position: "relative" }}>
          <button className="avatar" style={{ border: "none", cursor: "pointer" }} aria-label="Account menu" aria-expanded={open} onClick={() => setOpen(!open)}>{initials}</button>
          {open && (
            <div className="menu" role="menu">
              <div className="who"><b>{user?.name}</b><div className="tiny muted">{view === "sme" ? "Exporter account (sample data)" : "HalalLoop operations (sample data)"}</div></div>
              <button role="menuitem" onClick={() => { if (confirm("Start again with the sample week?")) { resetDemo(); try { localStorage.removeItem(VERIFIED_KEY); } catch { /* ignore */ } setOpen(false); go(HOME[view]); } }}><RotateCcw size={16} /> Restart sample week</button>
              <button role="menuitem" onClick={() => { logout(); go("/"); }}><LogOut size={16} /> Exit to home</button>
            </div>
          )}
        </div>
      </header>
      <div className="admin">
        <nav className="side" aria-label="Main">
          {sect && <div className="sect">{sect}</div>}
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}>
              <n.icon size={18} />{n.label}{!!n.badge && <span className="badge">{n.badge}</span>}
            </NavLink>
          ))}
          <div className="foot">
            <div className="row" style={{ gap: 6, color: "var(--green)", fontWeight: 600 }}><ShieldCheck size={15} /> Halal-only lorries</div>
            <div style={{ marginTop: 4 }}>JAKIM certifies the product. We protect it on the road.</div>
          </div>
        </nav>
        <main className="main">{children}</main>
      </div>
      <nav className="tabbar" aria-label="Main">
        {nav.slice(0, nav.length > 5 ? 4 : 5).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}>
            <n.icon size={21} />{n.short ?? n.label}{!!n.badge && <span className="badge">{n.badge}</span>}
          </NavLink>
        ))}
        {nav.length > 5 && (
          <button className="morebtn" aria-expanded={more} onClick={() => setMore(!more)}>
            <MoreHorizontal size={21} />More{nav.slice(4).some((n) => n.badge) && <span className="badge">•</span>}
          </button>
        )}
      </nav>
      {more && (
        <div className="sheet" role="menu" ref={sheetRef} onClick={() => setMore(false)}>
          {nav.slice(4).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} role="menuitem"><n.icon size={18} />{n.label}{!!n.badge && <span className="pill orange" style={{ marginLeft: "auto" }}>{n.badge}</span>}</NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export function PageHead({ title, note, action, crumb }: { title: string; note?: string; action?: ReactNode; crumb?: ReactNode }) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      {crumb}
      <div className="pagehead">
        <div>
          <h1>{title}</h1>
          {note && <p className="muted">{note}</p>}
        </div>
        {action}
      </div>
    </div>
  );
}
