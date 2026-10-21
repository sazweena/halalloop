import { Link } from "react-router-dom";
import { OWN_LORRY_PER_PALLET, PRICE_PER_PALLET } from "../lib/pricing";

const STEPS = [
  ["📦", "Pool", "Book pallets on a shared, halal-certified lorry. Pay per pallet, not per lorry."],
  ["🏷️", "Seal", "Every pallet gets a numbered halal seal. Only booked, certified goods can board."],
  ["📷", "Scan", "The driver scans every seal at every stop. Unknown pallets are refused."],
  ["✅", "Prove", "Your buyer scans one QR and sees the whole halal trip, recorded so no one can change it."],
];

export default function Landing() {
  return (
    <div>
      <section className="hero" style={{ padding: "28px 20px 40px" }}>
        <div style={{ maxWidth: 1000, margin: "0 auto" }} className="stack lg">
          <div className="row between">
            <div className="row">
              <img src="./logo.png" alt="HalalLoop logo" width={44} height={44} style={{ background: "#fff", borderRadius: 10, padding: 3 }} />
              <b style={{ fontSize: 20 }}>HalalLoop</b>
            </div>
            <Link to="/login" className="btn ghost sm" style={{ color: "var(--maroon)" }}>Log in</Link>
          </div>
          <div className="stack" style={{ maxWidth: 680, marginTop: 18 }}>
            <h1 style={{ fontSize: "clamp(30px, 6vw, 48px)" }}>Share the lorry. Keep it halal. Prove it.</h1>
            <p style={{ fontSize: 18, opacity: 0.92 }}>
              Halal-certified lorries that small halal exporters share, paying per pallet, from northern halal parks to Penang Port.
            </p>
            <div className="row wrap" style={{ marginTop: 6 }}>
              <Link to="/login" className="btn" style={{ background: "#fff", color: "var(--maroon)" }}>Log in to HalalLoop</Link>
              <Link to="/signup" className="btn" style={{ background: "rgba(255,255,255,.16)" }}>Register your SME</Link>
              <Link to="/verify" className="btn" style={{ background: "rgba(255,255,255,.16)" }}>Verify a Halal Passport</Link>
            </div>
          </div>
        </div>
      </section>
      <section style={{ maxWidth: 1000, margin: "-22px auto 0", padding: "0 16px 40px" }} className="stack lg">
        <div className="grid4">
          <div className="card stat"><div className="v" style={{ color: "var(--green)" }}>RM{PRICE_PER_PALLET}</div><div className="l">per pallet on a shared certified lorry</div></div>
          <div className="card stat"><div className="v" style={{ textDecoration: "line-through", color: "var(--red)" }}>RM{OWN_LORRY_PER_PALLET}</div><div className="l">per pallet on your own half-empty lorry</div></div>
          <div className="card stat"><div className="v">48 h</div><div className="l">lorry companies paid after delivery</div></div>
          <div className="card stat"><div className="v">0</div><div className="l">non-halal goods allowed on board</div></div>
        </div>
        <div className="grid4">
          {STEPS.map(([icon, t, d]) => (
            <div className="card row" key={t} style={{ alignItems: "flex-start" }}>
              <span style={{ fontSize: 30 }}>{icon}</span>
              <div><h3>{t}</h3><p className="muted small">{d}</p></div>
            </div>
          ))}
        </div>
        <p className="tiny muted" style={{ textAlign: "center" }}>
          HalalLoop never issues halal certificates. JAKIM certifies the product; we protect it on the road.
        </p>
      </section>
    </div>
  );
}
