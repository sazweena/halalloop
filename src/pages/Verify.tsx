import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Pill, Scanner, Timeline } from "../components/ui";
import { fmtDate } from "../data/ops";
import { decodePassport, verifyWire, type VerifiedPassport, type Wire } from "../lib/passportLink";
import { VERIFIED_KEY } from "../data/story";

/** Public page anyone opens from a Halal Passport QR. No login needed. */
export default function Verify() {
  const { code } = useParams();
  const nav = useNavigate();
  const [wire, setWire] = useState<Wire | null>(null);
  const [err, setErr] = useState("");
  const [tamper, setTamper] = useState(false);
  const [scan, setScan] = useState(false);
  const [paste, setPaste] = useState("");

  useEffect(() => {
    setWire(null);
    setErr("");
    if (!code) return;
    decodePassport(code).then((w) => {
      setWire(w);
      if (verifyWire(w).intact) try { localStorage.setItem(VERIFIED_KEY, w.id); } catch { /* ignore */ }
    }, () => setErr("This QR is not a valid HalalLoop passport."));
  }, [code]);

  const openLink = (text: string) => {
    const m = text.match(/verify\/([A-Za-z0-9_-]+)/);
    if (m) {
      setScan(false);
      nav(`/verify/${m[1]}`);
    } else setErr("That is not a HalalLoop passport link.");
  };

  let v: VerifiedPassport | null = null;
  if (wire) {
    const w: Wire = structuredClone(wire);
    if (tamper && w.ev.length > 3) w.ev[3][3] = w.ev[3][3] + " (edited later)";
    v = verifyWire(w);
  }

  return (
    <div style={{ maxWidth: 640, margin: "0 auto", padding: "20px 16px 60px" }} className="stack lg">
      <Link to="/" className="row" style={{ textDecoration: "none", color: "var(--ink)" }}>
        <img src="./logo.png" alt="" width={36} height={36} />
        <b>HalalLoop · Halal Passport check</b>
      </Link>

      {!code && (
        <div className="card stack">
          <h1>Verify a Halal Passport</h1>
          <p className="muted">Scan the QR code on the shipment documents, or paste the passport link.</p>
          <button className="btn" onClick={() => setScan(true)}>📷 Scan passport QR</button>
          <form className="row" onSubmit={(e) => { e.preventDefault(); openLink(paste); }}>
            <input className="input" placeholder="Paste passport link" value={paste} onChange={(e) => setPaste(e.target.value)} />
            <button className="btn ghost">Open</button>
          </form>
          {err && <div className="card bad small">{err}</div>}
        </div>
      )}
      {scan && <Scanner title="Scan a Halal Passport QR" onClose={() => setScan(false)} onCode={openLink} />}

      {code && !v && !err && <div className="card">Checking the passport…</div>}
      {code && err && <div className="card bad">{err}</div>}

      {v && (
        <>
          <div className={`card ${v.intact ? "ok" : "bad"} stack`}>
            <div className="row between">
              <h1 style={{ fontSize: 22 }}>{v.intact ? "✓ Record intact" : "✕ Record has been changed"}</h1>
              <Pill kind={v.intact ? "ok" : "bad"}>{v.events.length} steps</Pill>
            </div>
            <p className="small">
              {v.intact
                ? "Every step below matches its fingerprint (hash), and each step is linked to the one before it. Nothing has been edited since it was recorded."
                : "At least one step no longer matches its fingerprint. Someone changed this record after it was written, so it cannot be trusted."}
            </p>
          </div>
          <div className="card stack">
            <div className="row between wrap">
              <div>
                <div className="tiny muted">Passport</div>
                <b className="mono">{v.id}</b>
              </div>
              <Pill kind="info">{v.pallets} pallets</Pill>
            </div>
            <div className="grid2 small">
              <div><span className="muted">Exporter</span><br /><b>{v.company}</b></div>
              <div><span className="muted">Product</span><br /><b>{v.product}</b></div>
              <div><span className="muted">Halal certificate</span><br /><b className="mono">{v.cert}</b></div>
              <div><span className="muted">Lorry</span><br /><b>{v.lorry}</b></div>
              <div><span className="muted">Route</span><br /><b>{v.route}</b></div>
              <div><span className="muted">Departure</span><br /><b>{fmtDate(v.departure)}</b></div>
            </div>
          </div>
          <div className="card stack">
            <h2>The halal trip, step by step</h2>
            <Timeline events={v.events} />
            <div className="tiny muted mono" style={{ wordBreak: "break-all" }}>Final fingerprint: {v.root}</div>
          </div>
          <div className="card soft stack">
            <b>Test it: what if someone edits a past step?</b>
            <p className="small">Switch this on to change step 4's text, the way a dishonest edit would. The check fails straight away.</p>
            <button className={`btn ${tamper ? "green" : "red"}`} onClick={() => setTamper(!tamper)}>
              {tamper ? "Undo the edit" : "Simulate an edit to step 4"}
            </button>
          </div>
          <p className="tiny muted">
            HalalLoop records each step in a tamper-evident halal ledger (blockchain-style hash chain). Halal certificates are issued by JAKIM, not HalalLoop.
          </p>
        </>
      )}
    </div>
  );
}
