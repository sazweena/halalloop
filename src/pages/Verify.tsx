import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Camera, CheckCircle2, ShieldCheck, ShieldX, Sparkles } from "lucide-react";
import { EVENT_LUCIDE, Pill, Scanner, Timeline } from "../components/ui";
import { useData } from "../data/store";
import { passportOf } from "../data/passport";
import { encodePassport } from "../lib/passportLink";
import { EVENT_LABEL } from "../lib/ledger";
import { fmtDate } from "../data/ops";
import { decodePassport, verifyWire, type VerifiedPassport, type Wire } from "../lib/passportLink";
import { VERIFIED_KEY } from "../data/passport";

/** Public page anyone opens from a Halal Passport QR. No login needed. */
export default function Verify() {
  const { code } = useParams();
  const nav = useNavigate();
  const demo = !!(useLocation().state as { demo?: boolean } | null)?.demo;
  const [wire, setWire] = useState<Wire | null>(null);
  const [err, setErr] = useState("");
  const [tamper, setTamper] = useState(false);
  const [scan, setScan] = useState(false);
  const [paste, setPaste] = useState("");
  const s = useData();
  const [sample, setSample] = useState("");
  useEffect(() => {
    const b = s.bookings.find((x) => x.status === "delivered");
    if (b) encodePassport(passportOf(s, b)).then(setSample);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
  // Second check: compare against HalalLoop's own copy of the record (in the live service this is a server lookup).
  let copy: "match" | "differs" | "unknown" = "unknown";
  if (wire) {
    const w: Wire = structuredClone(wire);
    if (tamper && w.ev.length > 3) w.ev[3][3] = w.ev[3][3] + " ·  changed to say pallets were re-sealed";
    v = verifyWire(w);
    const b = s.bookings.find((x) => x.code === w.id);
    if (b) {
      const ref = passportOf(s, b);
      const root = b.chain.length ? b.chain[b.chain.length - 1].hash : "";
      const same = root === v.root && ref.company === v.company && ref.product === v.product && ref.cert === v.cert;
      copy = same && v.intact ? "match" : "differs";
    }
  }
  const ok = !!v && v.intact && copy === "match";
  const unsure = !!v && v.intact && copy === "unknown";
  useEffect(() => { if (tamper) window.scrollTo({ top: 0, behavior: "smooth" }); }, [tamper]);

  return (
    <div style={{ maxWidth: 640, margin: "0 auto", padding: "20px 16px 60px" }} className="stack lg">
      <div className="row between">
        <Link to="/" className="brand"><img src="./logo.png" alt="" /><span>HalalLoop</span></Link>
        <Link to="/" className="crumb"><ArrowLeft size={14} /> Home</Link>
      </div>

      {!code && (
        <div className="card stack">
          <span className="eyebrow">For buyers</span>
          <h1>Check a halal shipment</h1>
          <p className="muted">Scan the QR on the shipment papers. You'll see every check from the factory to the port, and whether anyone changed the record afterwards.</p>
          {sample && <button className="btn lg" onClick={() => nav(`/verify/${sample}`, { state: { demo: true } })}><Sparkles size={18} /> Open a sample shipment</button>}
          <button className="btn ghost" onClick={() => setScan(true)}><Camera size={17} /> Scan a QR with your camera</button>
          <form className="row" onSubmit={(e) => { e.preventDefault(); openLink(paste); }}>
            <input className="input" placeholder="…or paste the link from the QR" aria-label="Passport link" value={paste} onChange={(e) => setPaste(e.target.value)} />
            <button className="btn ghost">Open</button>
          </form>
          {err && <div className="card bad small">{err}</div>}
        </div>
      )}
      {scan && <Scanner title="Scan a trip-record QR" onClose={() => setScan(false)} onCode={openLink} />}

      {code && !v && !err && <div className="card stack"><div className="skeleton" style={{ height: 22, width: "40%" }} /><div className="skeleton" style={{ height: 14 }} /><div className="skeleton" style={{ height: 14, width: "70%" }} /></div>}
      {code && err && <div className="card bad">{err}</div>}

      {v && (
        <>
          <div className={`card ${ok ? "ok" : unsure ? "warn" : "bad"} stack`}>
            <div className="row between">
              <h1 style={{ fontSize: 22 }} className="row">{ok ? <ShieldCheck size={26} /> : <ShieldX size={26} />}{ok ? "Record intact" : unsure ? "Can't confirm with HalalLoop" : "Record has been changed"}</h1>
              <Pill kind={ok ? "ok" : unsure ? "warn" : "bad"}>{v.events.length} steps</Pill>
            </div>
            <p className="small">
              {!v.intact
                ? "A step no longer matches its fingerprint, so the links after it break too. Someone changed this record after it was written; don't rely on it."
                : copy === "differs"
                  ? `This link does not match HalalLoop's copy of ${v.id}. It may have been rebuilt or altered; ask the exporter for a fresh QR.`
                  : unsure
                    ? `The steps link together, but HalalLoop has no record called ${v.id}, so this link can't be trusted yet. Ask the exporter for the QR from their HalalLoop account.`
                    : `Every step matches its fingerprint and links to the step before it, and the record matches HalalLoop's copy of ${v.id}. Nothing has been edited since it was recorded.`}
            </p>
            <div className="row wrap tiny" style={{ gap: 6 }}>
              <span className={`pill ${v.intact ? "ok" : "bad"}`}>{v.intact ? "Chain of fingerprints: OK" : "Chain of fingerprints: broken"}</span>
              <span className={`pill ${copy === "match" ? "ok" : copy === "differs" ? "bad" : "warn"}`}>{copy === "match" ? "Matches HalalLoop's copy" : copy === "differs" ? "Differs from HalalLoop's copy" : "No HalalLoop record with this ID"}</span>
            </div>
            <div className="chain" aria-label="Chain of recorded steps">
              {v.events.map((e, i) => {
                const Ic = EVENT_LUCIDE[e.t] ?? CheckCircle2;
                const bad = e.ok === false;
                const first = bad && (i === 0 || v!.events[i - 1].ok !== false);
                return (
                  <div key={i} style={{ display: "contents" }}>
                    {i > 0 && <div className={`link ${bad ? "bad" : ""}`} />}
                    <div className={`blk ${bad ? "bad" : ""}`} title={e.d}>
                      <Ic size={14} />
                      <b>{i + 1}. {EVENT_LABEL[e.t]}</b>
                      <span className="mono" style={{ opacity: 0.7 }}>{bad ? (first ? "edited here" : "link broken") : `#${e.hash.slice(0, 6)}`}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="card soft small stack" style={{ gap: 6 }}>
            <div><b>What a green result proves:</b> no step was changed after it was recorded, and the link matches HalalLoop's record.</div>
            <div><b>What it doesn't prove:</b> that the product is halal (JAKIM certifies that, so check the certificate number on MYeHALAL), or that every entry was true when it was made.</div>
          </div>
          <div className="card stack">
            <div className="row between wrap">
              <div>
                <div className="tiny muted">Trip record</div>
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
            <div className="tiny muted mono" style={{ wordBreak: "break-all" }}>Fingerprint of the last step (it seals every step before it): {v.root}</div>
          </div>
          {demo && <div className="card soft stack">
            <b>What if someone edits a past step?</b>
            <p className="small">Try it: this rewrites step 4 after the fact, the way a dishonest edit would. The page jumps to the top so you can watch the chain turn red from step 4 on.</p>
            <button className={`btn ${tamper ? "green" : "red"}`} onClick={() => setTamper(!tamper)}>
              {tamper ? "Undo the edit" : "Edit step 4"}
            </button>
          </div>}
          <p className="tiny muted">
            Each step is recorded in a write-once, fingerprinted log. Halal certificates are issued by JAKIM, not HalalLoop.
          </p>
        </>
      )}
    </div>
  );
}
