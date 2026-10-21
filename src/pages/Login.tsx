import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { HOME } from "../App";
import { useToast } from "../components/ui";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../data/seed";
import { login, useUser } from "../data/store";

const ICON = { sme: "🏭", driver: "🚛", port: "⚓", admin: "📊" } as const;

export default function Login() {
  const user = useUser();
  const nav = useNavigate();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  if (user) return <Navigate to={HOME[user.role]} replace />;

  const go = (e: string, p: string) => {
    const u = login(e, p);
    if (!u) return toast("Wrong email or password.", "bad");
    nav(HOME[u.role]);
  };

  return (
    <div style={{ maxWidth: 940, margin: "0 auto", padding: "28px 16px" }}>
      <Link to="/" className="row" style={{ textDecoration: "none", color: "var(--ink)", marginBottom: 20 }}>
        <img src="./logo.png" alt="" width={40} height={40} />
        <b style={{ fontSize: 20 }}>HalalLoop</b>
      </Link>
      <div className="grid2" style={{ alignItems: "start" }}>
        <form className="card stack" onSubmit={(e) => { e.preventDefault(); go(email, password); }}>
          <h1>Log in</h1>
          <p className="muted small">One account for every role. We take you to the right screen.</p>
          <label className="field">Email<input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label className="field">Password<input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          <button className="btn block">Log in</button>
          <p className="small">New SME? <Link to="/signup">Register your company</Link></p>
        </form>
        <div className="card soft stack">
          <div>
            <h2>Try it as…</h2>
            <p className="small muted">Demo accounts (password <span className="mono">{DEMO_PASSWORD}</span>). Tap one to log in.</p>
          </div>
          {DEMO_ACCOUNTS.map((a) => (
            <button key={a.email} className="card row" style={{ cursor: "pointer", textAlign: "left", border: "1px solid var(--line)" }} onClick={() => go(a.email, DEMO_PASSWORD)}>
              <span style={{ fontSize: 28 }}>{ICON[a.role]}</span>
              <span className="grow">
                <b style={{ display: "block" }}>{a.label}</b>
                <span className="small muted">{a.note}</span>
              </span>
              <span aria-hidden style={{ color: "var(--orange)", fontWeight: 800 }}>→</span>
            </button>
          ))}
          <p className="tiny muted">Tip: open two browser tabs (e.g. Admin and Driver) to watch changes appear live.</p>
        </div>
      </div>
    </div>
  );
}
