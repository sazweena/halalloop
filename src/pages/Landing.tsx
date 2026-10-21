import { Link, useNavigate } from "react-router-dom";
import { demoLogin } from "../data/store";
import { OWN_LORRY_PER_PALLET, PRICE_PER_PALLET } from "../lib/pricing";

export default function Landing() {
  const nav = useNavigate();
  const enter = (role: "sme" | "admin") => {
    demoLogin(role);
    nav(role === "sme" ? "/sme" : "/ops");
  };
  return (
    <div>
      <section className="hero" style={{ padding: "26px 20px 70px" }}>
        <div style={{ maxWidth: 1060, margin: "0 auto" }} className="stack lg">
          <div className="row between">
            <div className="row">
              <img src="./logo.png" alt="HalalLoop logo" width={44} height={44} style={{ background: "#fff", borderRadius: 10, padding: 3 }} />
              <b style={{ fontSize: 20 }}>HalalLoop</b>
            </div>
            <Link to="/login" className="btn ghost sm" style={{ color: "var(--maroon)" }}>Log in</Link>
          </div>
          <div className="stack" style={{ maxWidth: 720, marginTop: 10 }}>
            <h1 style={{ fontSize: "clamp(30px, 6vw, 50px)" }}>Share the lorry. Keep it halal. Prove it.</h1>
            <p style={{ fontSize: 18, opacity: 0.92 }}>
              Small halal exporters share halal-certified lorries and pay per pallet: <b>RM{PRICE_PER_PALLET}</b> instead of <b>RM{OWN_LORRY_PER_PALLET}</b>. Every pallet is sealed and scanned, and buyers verify the trip with one QR code.
            </p>
          </div>
        </div>
      </section>
      <section style={{ maxWidth: 1060, margin: "-48px auto 0", padding: "0 16px 40px" }} className="stack lg">
        <div className="grid2">
          <button className="big-cta" style={{ background: "var(--maroon)" }} onClick={() => enter("sme")}>
            <span style={{ fontSize: 36 }}>🏭</span>
            <b style={{ fontSize: 24 }}>SME Portal</b>
            <span style={{ opacity: 0.9 }}>See it as Puan Aida, a sambal maker in Kedah: book 4 pallets, pay a fixed price, and get a Halal Passport for her buyer.</span>
            <span className="btn" style={{ background: "#fff", color: "var(--maroon)", justifySelf: "start", marginTop: 6 }}>Open SME Portal →</span>
          </button>
          <button className="big-cta" style={{ background: "var(--navy)" }} onClick={() => enter("admin")}>
            <span style={{ fontSize: 36 }}>📊</span>
            <b style={{ fontSize: 24 }}>Operations Control Tower</b>
            <span style={{ opacity: 0.9 }}>See how it really works: fill the lorry, assign a certified lorry, run the trip seal by seal, pay the lorry company, and check the halal ledger.</span>
            <span className="btn" style={{ background: "#fff", color: "var(--navy)", justifySelf: "start", marginTop: 6 }}>Open Operations →</span>
          </button>
        </div>
        <Link to="/verify" className="card row" style={{ textDecoration: "none", color: "inherit" }}>
          <span style={{ fontSize: 30 }}>✅</span>
          <div className="grow"><b>Verify a Halal Passport</b><div className="small muted">For buyers: scan the QR on a shipment to check its halal trip. No account needed.</div></div>
          <span className="btn ghost sm">Open</span>
        </Link>
        <p className="tiny muted" style={{ textAlign: "center" }}>
          Demo with sample data. A step-by-step guide opens inside. HalalLoop never issues halal certificates; JAKIM certifies the product, we protect it on the road.
        </p>
      </section>
    </div>
  );
}
