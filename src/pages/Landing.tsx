import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Factory, LayoutDashboard, Lock, PackageCheck, QrCode, ScanLine, ShieldCheck, Truck } from "lucide-react";
import { LoadView } from "../components/three/Stage3D";
import { demoLogin, useData } from "../data/store";
import { slotsFor } from "../data/views";
import * as op from "../data/ops";
import { HAULIER_SHARE, LORRY_CAPACITY, OWN_LORRY_PER_PALLET, PRICE_PER_PALLET } from "../lib/pricing";

export default function Landing() {
  const nav = useNavigate();
  const s = useData();
  const open = s.departures.filter((d) => d.status === "open").sort((a, b) => a.date - b.date)[0];
  const booked = open ? op.palletsOn(s, open.id) : 0;
  const enter = (role: "sme" | "admin") => {
    demoLogin(role);
    nav(role === "sme" ? "/sme" : "/ops");
  };
  const saving = Math.round((1 - PRICE_PER_PALLET / OWN_LORRY_PER_PALLET) * 100);
  return (
    <div>
      <section className="land-hero">
        <div className="land-wrap">
          <nav className="land-nav">
            <span className="brand"><img src="./logo.png" alt="" />HalalLoop</span>
            <div className="row">
              <Link to="/verify" className="btn ghost sm"><ScanLine size={15} /> Check a shipment</Link>
              <Link to="/login" className="btn ghost sm">Log in</Link>
            </div>
          </nav>
          <div className="land-grid">
            <div>
              <span className="pill ok plain wrapok"><ShieldCheck size={14} /> Halal-certified lorries only · Kedah &amp; Penang → Penang Port</span>
              <h1 style={{ marginTop: 16 }}>Share the lorry.<br />Keep it halal. <em>Prove it.</em></h1>
              <p className="land-sub">
                Small halal exporters book space on a shared, halal-certified lorry and pay per pallet: <b>RM{PRICE_PER_PALLET}</b> instead of about <b>RM{OWN_LORRY_PER_PALLET}</b> on a half-empty lorry. Every pallet is sealed and scanned, and your buyer checks the whole trip with one QR code.
              </p>
              <div className="row wrap" style={{ marginTop: 24, gap: 10 }}>
                <button className="btn lg" onClick={() => enter("sme")}>Book pallets now <ArrowRight size={18} /></button>
                <button className="btn lg ghost" onClick={() => enter("admin")}>For operators: control tower</button>
              </div>
              <p className="tiny muted" style={{ marginTop: 12 }}>No sign-up needed. You're using a sample week with sample companies.</p>
            </div>
            <LoadView slots={open ? slotsFor(s, open.id) : []} height={380} spin hud={
              <>
                <div className="hud"><span className="pill info">{open ? `Lorry for ${op.fmtDate(open.date)}` : "Next lorry"}</span><span className="pill orange">{booked} of {LORRY_CAPACITY} pallets booked</span></div>
                <div className="hud-b"><span className="pill plain" style={{ background: "rgba(255,255,255,.92)" }}>Drag to turn the lorry</span></div>
              </>
            } />
          </div>
        </div>
      </section>

      <div className="land-wrap stack lg" style={{ paddingBottom: 56 }}>
        <div className="doors">
          <button className="door" onClick={() => enter("sme")}>
            <span className="ic" style={{ background: "var(--orange-soft)", color: "var(--orange-2)" }}><Factory size={22} /></span>
            <b>I export halal goods</b>
            <span className="muted small">Book pallet space on this week's lorry, pay one fixed price, and send your buyer a trip record.</span>
            <span className="go">Open exporter portal <ArrowRight size={16} /></span>
          </button>
          <button className="door" onClick={() => enter("admin")}>
            <span className="ic" style={{ background: "#eef0f3", color: "var(--ink)" }}><LayoutDashboard size={22} /></span>
            <b>I run operations</b>
            <span className="muted small">Fill the lorry, assign a certified lorry company, follow the trip live in 3D and pay the driver's company.</span>
            <span className="go">Open control tower <ArrowRight size={16} /></span>
          </button>
          <Link to="/verify" className="door">
            <span className="ic" style={{ background: "var(--green-bg)", color: "var(--green)" }}><QrCode size={22} /></span>
            <b>I'm a buyer</b>
            <span className="muted small">Scan the QR on a shipment to see every halal check from factory to port, and whether anything was edited.</span>
            <span className="go">Check a shipment <ArrowRight size={16} /></span>
          </Link>
        </div>

        <section className="stack" style={{ marginTop: 24 }}>
          <span className="eyebrow">How a pallet travels</span>
          <div className="howrow">
            {[
              [PackageCheck, "Book by Tuesday 6 PM", "Choose pallets, see the price, pay. Money is held safely until delivery."],
              [Lock, "Sealed at your door", "Each pallet gets a numbered, tamper-evident seal. Only certified goods can book."],
              [Truck, "Scanned at every stop", "The driver scans each seal and refuses any pallet not on today's list."],
              [ScanLine, "Proof at the port", "The port checks seals are intact. Your buyer scans one QR to see it all."],
            ].map(([Icon, t, d], i) => {
              const I = Icon as typeof Lock;
              return (
                <div key={i} className="card how">
                  <div className="row"><span className="n">{i + 1}</span><I size={18} className="muted" /></div>
                  <b>{t as string}</b>
                  <span className="small muted">{d as string}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="facts">
          <div className="fact"><div className="v">RM{PRICE_PER_PALLET}</div><div className="small muted">per pallet, about {saving}% less than a half-empty lorry</div></div>
          <div className="fact"><div className="v">{Math.round(HAULIER_SHARE * 100)}%</div><div className="small muted">of pallet charges go to the certified lorry company, paid within 48 hours</div></div>
          <div className="fact"><div className="v">{LORRY_CAPACITY}</div><div className="small muted">pallet spaces per lorry; it leaves once 10+ are booked</div></div>
          <div className="fact"><div className="v">0</div><div className="small muted">certificates issued by us: JAKIM certifies the product, we protect it on the road</div></div>
        </section>
      </div>
    </div>
  );
}
