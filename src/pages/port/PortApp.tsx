import { useCallback, useState } from "react";
import { Link, Route, Routes, useParams } from "react-router-dom";
import { Empty, MobileShell, Pill, Scanner, SignaturePad, useAct, useToast } from "../../components/ui";
import * as op from "../../data/ops";
import { run, useData, useUser } from "../../data/store";

const TABS = [
  { to: "/port", icon: "⚓", label: "Incoming" },
  { to: "/port/history", icon: "📋", label: "Received" },
];

export default function PortApp() {
  return (
    <MobileShell tabs={TABS} roleLabel="Port consolidator · Penang Port">
      <Routes>
        <Route index element={<Incoming />} />
        <Route path="load/:id" element={<Load />} />
        <Route path="history" element={<History />} />
      </Routes>
    </MobileShell>
  );
}

const STATUS: Record<string, [string, string]> = {
  assigned: ["Pickups not started", ""],
  loading: ["Picking up", "info"],
  in_transit: ["On the way", "orange"],
  arrived: ["At your gate", "warn"],
};

function Incoming() {
  const s = useData();
  const loads = s.departures.filter((d) => ["assigned", "loading", "in_transit", "arrived"].includes(d.status)).sort((a, b) => a.date - b.date);
  return (
    <div className="stack lg">
      <h1>Incoming halal loads</h1>
      <p className="small muted">Check that every seal matches and is unbroken, then sign. Signing releases payment to the lorry company.</p>
      {!loads.length && <Empty>No loads on the way.</Empty>}
      {loads.map((d) => {
        const h = op.haulierName(s, d);
        const [label, kind] = STATUS[d.status];
        return (
          <Link key={d.id} to={`/port/load/${d.id}`} className="card row" style={{ textDecoration: "none", color: "inherit" }}>
            <span style={{ fontSize: 30 }}>🚛</span>
            <div className="grow">
              <b>{d.code} · {h?.plate}</b>
              <div className="small muted">{op.palletsOn(s, d.id)} pallets · {d.stops.length} SMEs · {op.fmtDate(d.date)}</div>
            </div>
            <Pill kind={kind}>{label}</Pill>
          </Link>
        );
      })}
    </div>
  );
}

function Load() {
  const { id } = useParams();
  const s = useData();
  const user = useUser()!;
  const act = useAct();
  const toast = useToast();
  const [scanning, setScanning] = useState(false);
  const [name, setName] = useState(user.name);
  const [sig, setSig] = useState("");
  const d = s.departures.find((x) => x.id === id);

  const onCode = useCallback((code: string) => {
    const r = run((st) => op.portCheck(st, id!, code, true, user.name));
    const res = r.ok ? r.value : { ok: false, msg: r.error };
    toast(res.msg, res.ok ? "ok" : "bad");
  }, [id, user.name, toast]);

  if (!d) return <Empty>Load not found.</Empty>;
  const seals = op.sealsOf(s, d.id);
  const checked = seals.filter((x) => x.status === "intact" || x.status === "broken").length;
  const h = op.haulierName(s, d);

  return (
    <div className="stack lg">
      <Link to="/port" className="small">← Incoming</Link>
      <div>
        <h1>{d.code}</h1>
        <div className="small muted">{h?.plate} · {h?.name} · from {d.route.split(" → ")[0]}</div>
      </div>
      {d.status !== "arrived" && d.status !== "delivered" && <div className="card warn small">This lorry has not arrived yet. You can check seals once the driver marks arrival.</div>}
      {d.status === "delivered" && d.pod && (
        <div className="card ok stack">
          <b>✓ Received and signed by {d.pod.name}</b>
          <div className="small">{op.fmtTime(d.pod.at)}</div>
          {d.pod.signature.startsWith("data:") && <img src={d.pod.signature} alt="Signature" style={{ background: "#fff", borderRadius: 8, maxHeight: 90 }} />}
        </div>
      )}
      <div className="card stack">
        <div className="row between"><h2>Seal check</h2><b>{checked}/{seals.length}</b></div>
        {d.status === "arrived" && <button className="btn block" onClick={() => setScanning(true)}>📷 Scan seals</button>}
        {d.stops.map((smeId) => {
          const x = op.sme(s, smeId);
          const mine = seals.filter((z) => s.bookings.find((b) => b.id === z.bookingId)!.smeId === smeId);
          return (
            <div key={smeId} className="stack" style={{ gap: 6 }}>
              <b className="small">{x.company}</b>
              {mine.map((z) => (
                <div key={z.id} className="row between" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 6 }}>
                  <span className="mono">{z.id}</span>
                  {z.status === "loaded" && d.status === "arrived" ? (
                    <span className="row" style={{ gap: 6 }}>
                      <button className="btn green sm" onClick={() => act((st) => op.portCheck(st, d.id, z.id, true, user.name).msg)}>Intact</button>
                      <button className="btn ghost sm" onClick={() => act((st) => op.portCheck(st, d.id, z.id, false, user.name).msg)}>Broken</button>
                    </span>
                  ) : (
                    <Pill kind={z.status === "intact" ? "ok" : z.status === "broken" ? "bad" : ""}>{z.status === "intact" ? "Intact ✓" : z.status === "broken" ? "Broken ✕" : "On lorry"}</Pill>
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {d.status === "arrived" && (
        <div className="card stack">
          <h2>Sign for the load</h2>
          <label className="field">Your name<input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <SignaturePad onChange={setSig} />
          <button className="btn maroon block" disabled={checked < seals.length || !sig} onClick={() => act((st) => op.signDelivery(st, d.id, name, sig), "Signed. Proof of delivery sent to every SME and buyer.")}>
            ✍️ Sign proof of delivery
          </button>
          {checked < seals.length && <p className="tiny muted">Check all {seals.length} seals first.</p>}
        </div>
      )}
      {scanning && <Scanner onCode={onCode} onClose={() => setScanning(false)} title="Scan seals at the gate" />}
    </div>
  );
}

function History() {
  const s = useData();
  const done = s.departures.filter((d) => d.status === "delivered").sort((a, b) => b.date - a.date);
  return (
    <div className="stack lg">
      <h1>Received loads</h1>
      {!done.length && <Empty>Nothing received yet.</Empty>}
      {done.map((d) => (
        <Link key={d.id} to={`/port/load/${d.id}`} className="card row between" style={{ textDecoration: "none", color: "inherit" }}>
          <div><b>{d.code}</b><div className="small muted">{op.palletsOn(s, d.id)} pallets · signed {d.pod ? op.fmtTime(d.pod.at) : ""}</div></div>
          <Pill kind="ok">Delivered</Pill>
        </Link>
      ))}
    </div>
  );
}
