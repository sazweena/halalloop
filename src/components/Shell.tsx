import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { logout, resetDemo, useData, useUser } from "../data/store";
import { story, VERIFIED_KEY } from "../data/story";

export interface NavItem {
  to: string;
  icon: string;
  label: string;
  badge?: number;
  end?: boolean;
}

const VIEWS = {
  sme: { name: "SME Portal", sub: "What HalalLoop does for the exporter", color: "var(--maroon)", home: "/sme" },
  admin: { name: "Operations", sub: "How the network really runs", color: "var(--navy)", home: "/ops" },
} as const;

/** Shared layout for both views: demo bar, sidebar, page area and the guide. */
export function Shell({ view, nav, children }: { view: "sme" | "admin"; nav: NavItem[]; children: ReactNode }) {
  const user = useUser();
  const go = useNavigate();
  const [guide, setGuide] = useState(() => localStorage.getItem("halalloop:guide") !== "closed");
  const v = VIEWS[view];

  const toggleGuide = (open: boolean) => {
    setGuide(open);
    try { localStorage.setItem("halalloop:guide", open ? "open" : "closed"); } catch { /* ignore */ }
  };
  // Go through #/demo so the sign-in happens before the new page's guard runs.
  const switchTo = (target: "sme" | "admin", path?: string) =>
    go(`/demo/${target === "admin" ? "ops" : "sme"}?to=${encodeURIComponent(path ?? VIEWS[target].home)}`);

  return (
    <div>
      <div className="demobar">
        <span className="pill" style={{ background: "#ffcf4a", color: "#3a2600" }}>DEMO</span>
        <div className="seg" role="tablist" aria-label="Switch view">
          <button role="tab" aria-selected={view === "sme"} className={view === "sme" ? "on" : ""} onClick={() => switchTo("sme")}>🏭 SME Portal</button>
          <button role="tab" aria-selected={view === "admin"} className={view === "admin" ? "on" : ""} onClick={() => switchTo("admin")}>📊 Operations</button>
        </div>
        <div className="row" style={{ marginLeft: "auto", gap: 6 }}>
          <button className="dbtn" onClick={() => toggleGuide(!guide)}>🧭 {guide ? "Hide guide" : "Guide"}</button>
          <button className="dbtn hide-sm" onClick={() => { if (confirm("Start the demo again from the beginning?")) { resetDemo(); try { localStorage.removeItem(VERIFIED_KEY); } catch { /* ignore */ } go(v.home); } }}>↺ Reset</button>
          <button className="dbtn hide-sm" onClick={() => { logout(); go("/"); }}>Exit</button>
        </div>
      </div>
      <div className="admin">
        <nav className="side" style={{ background: v.color }}>
          <div className="brand" style={{ padding: "4px 8px 14px" }}>
            <div className="row">
              <img src="./logo.png" alt="" width={36} height={36} style={{ background: "#fff", borderRadius: 9, padding: 2 }} />
              <div><b>{v.name}</b><div className="tiny" style={{ opacity: 0.8 }}>{v.sub}</div></div>
            </div>
            {user && <div className="tiny" style={{ marginTop: 10, opacity: 0.85 }}>Signed in as <b>{user.name}</b></div>}
          </div>
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}>
              <span aria-hidden>{n.icon}</span>{n.label}{!!n.badge && <span className="badge">{n.badge}</span>}
            </NavLink>
          ))}
        </nav>
        <main className="main">{children}</main>
      </div>
      {guide && <Guide onClose={() => toggleGuide(false)} onGo={switchTo} />}
    </div>
  );
}

export function PageHead({ title, note, action }: { title: string; note: string; action?: ReactNode }) {
  return (
    <div className="row between wrap" style={{ marginBottom: 4 }}>
      <div>
        <h1>{title}</h1>
        <p className="muted small" style={{ marginTop: 4 }}>{note}</p>
      </div>
      {action}
    </div>
  );
}

function Guide({ onClose, onGo }: { onClose: () => void; onGo: (v: "sme" | "admin", path: string) => void }) {
  const s = useData();
  const loc = useLocation();
  const [verified, setVerified] = useState(() => localStorage.getItem(VERIFIED_KEY));
  useEffect(() => {
    const read = () => setVerified(localStorage.getItem(VERIFIED_KEY));
    window.addEventListener("storage", read);
    window.addEventListener("focus", read);
    return () => { window.removeEventListener("storage", read); window.removeEventListener("focus", read); };
  }, []);
  useEffect(() => setVerified(localStorage.getItem(VERIFIED_KEY)), [loc.pathname]);
  const [all, setAll] = useState(false);
  const steps = story(s, verified);
  const next = steps.find((x) => !x.done);
  const doneCount = steps.filter((x) => x.done).length;
  const shown = all ? steps : next ? [next] : [];
  return (
    <aside className="guide" aria-label="Demo guide">
      <div className="row between">
        <b>🧭 Demo guide · {doneCount}/6</b>
        <span className="row" style={{ gap: 10 }}>
          <button className="linkbtn small" onClick={() => setAll(!all)}>{all ? "Less" : "All steps"}</button>
          <button className="linkbtn small" onClick={onClose}>Hide</button>
        </span>
      </div>
      <div className="fill" style={{ height: 6 }}><i style={{ width: `${(doneCount / 6) * 100}%`, background: "var(--green)" }} /></div>
      <ol className="guide-list">
        {shown.map((x) => (
          <li key={x.n} className={x.done ? "done" : x === next ? "now" : ""}>
            <span className="gnum">{x.done ? "✓" : x.n}</span>
            <span className="grow">
              <b>{x.title}</b>
              <span className="tiny muted" style={{ display: "block" }}>{x.who}</span>
            </span>
            {x === next && <button className="btn sm" onClick={() => onGo(x.view, x.to)}>Go</button>}
          </li>
        ))}
      </ol>
      {!next && <div className="card ok small">All 6 steps done! Use ↺ Reset at the top to run it again.</div>}
    </aside>
  );
}
