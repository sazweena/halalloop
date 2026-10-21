import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAct } from "../components/ui";
import * as op from "../data/ops";
import { login } from "../data/store";
import { HALAL_READY_FEE } from "../lib/pricing";

const PARKS = ["Kedah Halal Park", "Perlis Halal Park", "Penang Halal Park", "Perak Halal Park"];

export default function SignUp() {
  const act = useAct();
  const nav = useNavigate();
  const [certified, setCertified] = useState(true);
  const [f, setF] = useState({ company: "", owner: "", email: "", password: "", phone: "", park: PARKS[0], product: "", certNo: "", certExpiry: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = act((s) =>
      op.signUpSme(s, {
        ...f,
        certNo: certified ? f.certNo : "",
        certExpiry: certified && f.certExpiry ? new Date(f.certExpiry + "T23:59:00").getTime() : 0,
      }),
    );
    if (r) {
      login(f.email, f.password);
      nav("/sme");
    }
  };

  return (
    <div style={{ maxWidth: 620, margin: "0 auto", padding: "24px 16px 60px" }}>
      <Link to="/login" className="small">← Back to log in</Link>
      <form className="card stack" style={{ marginTop: 12 }} onSubmit={submit}>
        <h1>Register your SME</h1>
        <p className="muted small">Takes 2 minutes. We check your halal certificate before your first booking.</p>
        <div className="grid2">
          <label className="field">Company name<input className="input" value={f.company} onChange={set("company")} required /></label>
          <label className="field">Your name<input className="input" value={f.owner} onChange={set("owner")} required /></label>
          <label className="field">Email<input className="input" type="email" value={f.email} onChange={set("email")} required /></label>
          <label className="field">Password<input className="input" type="password" minLength={6} value={f.password} onChange={set("password")} required /></label>
          <label className="field">Phone<input className="input" value={f.phone} onChange={set("phone")} /></label>
          <label className="field">Halal park<select className="input" value={f.park} onChange={set("park")}>{PARKS.map((p) => <option key={p}>{p}</option>)}</select></label>
        </div>
        <label className="field">What do you make?<input className="input" placeholder="e.g. sambal, frozen nuggets, biscuits" value={f.product} onChange={set("product")} /></label>

        <div className="card soft stack">
          <b>Do you already have a JAKIM halal certificate?</b>
          <div className="row wrap">
            <button type="button" className={`btn sm ${certified ? "" : "ghost"}`} onClick={() => setCertified(true)}>Yes, I'm certified</button>
            <button type="button" className={`btn sm ${certified ? "ghost" : ""}`} onClick={() => setCertified(false)}>Not yet</button>
          </div>
          {certified ? (
            <div className="grid2">
              <label className="field">Certificate number<input className="input mono" placeholder="As printed on your certificate" value={f.certNo} onChange={set("certNo")} required /></label>
              <label className="field">Valid until<input className="input" type="date" value={f.certExpiry} onChange={set("certExpiry")} required /></label>
            </div>
          ) : (
            <p className="small">
              No problem. Join our <b>Halal-Ready package (RM{HALAL_READY_FEE})</b>: training with our halal-institute partner to help you apply to JAKIM.
              Eligible Bumiputera SMEs may get MARA certification support. Once JAKIM certifies you, you can book straight away.
              <br /><span className="muted tiny">HalalLoop never issues halal certificates; only JAKIM and state religious councils do.</span>
            </p>
          )}
        </div>
        <button className="btn block">{certified ? "Create account" : "Create account & join Halal-Ready"}</button>
      </form>
    </div>
  );
}
