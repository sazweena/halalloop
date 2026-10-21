import { useCallback, useState } from "react";
import { Route, Routes } from "react-router-dom";
import { Empty, MobileShell, Pill, Scanner, Stat, readPhoto, useAct, useToast } from "../../components/ui";
import * as op from "../../data/ops";
import { run, useData, useUser } from "../../data/store";
import type { Departure } from "../../data/types";
import { rm } from "../../lib/pricing";

const TABS = [
  { to: "/driver", icon: "🚛", label: "Today's run" },
  { to: "/driver/earnings", icon: "💸", label: "Earnings" },
];

export default function DriverApp() {
  return (
    <MobileShell tabs={TABS} roleLabel="Driver app">
      <Routes>
        <Route index element={<Today />} />
        <Route path="earnings" element={<Earnings />} />
      </Routes>
    </MobileShell>
  );
}

/** A plain picture of an empty lorry for laptops with no camera. */
function samplePhoto() {
  const c = document.createElement("canvas");
  c.width = 480; c.height = 270;
  const g = c.getContext("2d")!;
  g.fillStyle = "#d9dde3"; g.fillRect(0, 0, 480, 270);
  g.fillStyle = "#f4f5f7"; g.fillRect(60, 40, 360, 190);
  g.strokeStyle = "#9aa3ad"; g.lineWidth = 4; g.strokeRect(60, 40, 360, 190);
  g.fillStyle = "#1e8e4e"; g.font = "bold 22px sans-serif"; g.fillText("Empty & clean ✓", 150, 145);
  g.fillStyle = "#555"; g.font = "14px sans-serif"; g.fillText(new Date().toLocaleString("en-MY"), 70, 255);
  return c.toDataURL("image/jpeg", 0.7);
}

function Today() {
  const s = useData();
  const user = useUser()!;
  const runs = s.departures
    .filter((d) => d.haulierId === user.haulierId && ["assigned", "loading", "in_transit", "arrived"].includes(d.status))
    .sort((a, b) => a.date - b.date);
  const d = runs[0];
  if (!d) {
    const done = s.departures.filter((x) => x.haulierId === user.haulierId && x.status === "delivered").length;
    return (
      <div className="stack lg">
        <h1>Today's run</h1>
        <Empty>No run assigned to you yet. The HalalLoop team assigns lorries after bookings close.<br /><br />Trips completed: <b>{done}</b></Empty>
      </div>
    );
  }
  return <RunView d={d} driver={user.name} />;
}

function RunView({ d, driver }: { d: Departure; driver: string }) {
  const s = useData();
  const act = useAct();
  const toast = useToast();
  const [photo, setPhoto] = useState("");
  const [noHaram, setNoHaram] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [last, setLast] = useState<{ ok: boolean; msg: string } | null>(null);
  const seals = op.sealsOf(s, d.id);
  const loaded = seals.filter((x) => x.status !== "issued").length;
  const h = op.haulierName(s, d)!;

  const onCode = useCallback((code: string) => {
    const r = run((st) => op.scanAtPickup(st, d.id, code, driver));
    const res = r.ok ? r.value : { ok: false, msg: r.error };
    setLast(res);
    toast(res.msg, res.ok ? "ok" : "bad");
    if (navigator.vibrate) navigator.vibrate(res.ok ? 60 : [80, 60, 80]);
  }, [d.id, driver, toast]);

  const step = { assigned: 1, loading: 2, in_transit: 3, arrived: 4 }[d.status as "assigned"] ?? 4;

  return (
    <div className="stack lg">
      <div>
        <div className="tiny muted">{d.code} · {op.fmtDate(d.date)}</div>
        <h1>{d.route}</h1>
        <div className="row wrap" style={{ marginTop: 6 }}>
          <Pill kind="ok">{h.plate} · MS 2400</Pill>
          <Pill kind="info">{seals.length} pallets · {d.stops.length} stops</Pill>
        </div>
      </div>

      <div className="row" style={{ gap: 6 }}>
        {["Clean check", "Pick up", "Drive", "At port"].map((t, i) => (
          <div key={t} className="grow" style={{ textAlign: "center" }}>
            <div style={{ height: 6, borderRadius: 4, background: i + 1 <= step ? "var(--orange)" : "#e5e5e5" }} />
            <div className="tiny" style={{ marginTop: 4, fontWeight: i + 1 === step ? 700 : 400 }}>{t}</div>
          </div>
        ))}
      </div>

      {d.status === "assigned" && (
        <div className="card stack">
          <h2>1. Clean-lorry check</h2>
          <p className="small muted">Before the first pickup, photograph the empty lorry and confirm there are no non-halal goods on board.</p>
          {photo ? <img src={photo} alt="Clean lorry" style={{ width: "100%", borderRadius: 12 }} /> : null}
          <div className="row wrap">
            <label className="btn ghost sm" style={{ cursor: "pointer" }}>
              📷 Take photo
              <input type="file" accept="image/*" capture="environment" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await readPhoto(f)); }} />
            </label>
            <button className="btn ghost sm" onClick={() => setPhoto(samplePhoto())}>Use sample photo (demo)</button>
          </div>
          <label className="row small"><input type="checkbox" checked={noHaram} onChange={(e) => setNoHaram(e.target.checked)} /> No pork, alcohol or other non-halal goods on board</label>
          <button className="btn block" disabled={!photo || !noHaram} onClick={() => act((st) => op.cleanCheck(st, d.id, photo, driver), "Clean check saved to the halal ledger.")}>Start pickups</button>
        </div>
      )}

      {d.status === "loading" && (
        <>
          <div className="card stack">
            <div className="row between">
              <h2>2. Pick up & scan</h2>
              <b>{loaded}/{seals.length}</b>
            </div>
            <div className="fill"><i style={{ width: `${(loaded / seals.length) * 100}%`, background: "var(--green)" }} /></div>
            <button className="btn block" onClick={() => setScanning(true)}>📷 Scan seal</button>
            {last && <div className={`card ${last.ok ? "ok" : "bad"} small`}>{last.ok ? "✓ " : "⛔ "}{last.msg}</div>}
          </div>
          {d.stops.map((smeId, i) => {
            const x = op.sme(s, smeId);
            const mine = seals.filter((z) => s.bookings.find((b) => b.id === z.bookingId)!.smeId === smeId);
            const done = mine.every((z) => z.status !== "issued");
            return (
              <div className={`card stack ${done ? "ok" : ""}`} key={smeId}>
                <div className="row between">
                  <div>
                    <div className="tiny muted">Stop {i + 1}</div>
                    <b>{x.company}</b>
                    <div className="tiny muted">{x.park} · {x.product}</div>
                  </div>
                  <Pill kind={done ? "ok" : "warn"}>{done ? "Loaded" : `${mine.filter((z) => z.status === "issued").length} to scan`}</Pill>
                </div>
                <div className="row wrap" style={{ gap: 6 }}>
                  {mine.map((z) => (
                    <button key={z.id} className={`pill ${z.status === "issued" ? "" : "ok"}`} style={{ border: "none", cursor: z.status === "issued" ? "pointer" : "default", fontSize: 13, padding: "6px 10px" }}
                      title="Demo: tap to simulate scanning this seal" onClick={() => z.status === "issued" && onCode(z.id)}>
                      {z.status === "issued" ? "▢" : "✓"} <span className="mono">{z.id}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          <div className="demo-note">
            Demo: tap a seal number above to simulate a scan, or{" "}
            <button className="linkbtn" onClick={() => onCode("HL-9999")}>try loading an unknown pallet (HL-9999)</button>.
          </div>
          <button className="btn maroon block" disabled={loaded < seals.length} onClick={() => act((st) => op.lockAndGo(st, d.id, driver), "Door locked. Drive safe!")}>
            🔒 Lock door & drive to port
          </button>
        </>
      )}

      {d.status === "in_transit" && (
        <div className="card stack">
          <h2>3. On the road</h2>
          <div className="card ok small">🔒 Door locked · GPS on · {loaded} pallets sealed. Any unplanned stop or door opening alerts the HalalLoop team.</div>
          <button className="btn block" onClick={() => act((st) => op.arrive(st, d.id, driver), "Arrival recorded. Hand over to the port team.")}>⚓ I've arrived at the port</button>
        </div>
      )}

      {d.status === "arrived" && (
        <div className="card stack">
          <h2>4. At the port</h2>
          <p className="small">The port team is checking the seals. You'll be paid within 48 hours after they sign.</p>
          <Pill kind="warn">Waiting for port signature</Pill>
        </div>
      )}

      {scanning && <Scanner onCode={onCode} onClose={() => setScanning(false)} />}
    </div>
  );
}

function Earnings() {
  const s = useData();
  const user = useUser()!;
  const mine = s.payouts.filter((p) => p.haulierId === user.haulierId);
  const paid = mine.filter((p) => p.status === "released").reduce((n, p) => n + p.amount, 0);
  const held = mine.filter((p) => p.status === "held").reduce((n, p) => n + p.amount, 0);
  return (
    <div className="stack lg">
      <h1>Earnings</h1>
      <div className="grid4">
        <Stat v={rm(paid)} l="paid to your company" color="var(--green)" />
        <Stat v={rm(held)} l="releasing within 48 h" />
      </div>
      <p className="small muted">You receive 85% of every booking on your lorry, paid within 48 hours of the port signing.</p>
      {mine.map((p) => {
        const d = op.dep(s, p.depId);
        return (
          <div key={p.depId} className="card row between">
            <div><b>{d.code}</b><div className="small muted">{op.fmtDate(d.date)} · {op.palletsOn(s, d.id)} pallets</div></div>
            <div style={{ textAlign: "right" }}><b>{rm(p.amount)}</b><br /><Pill kind={p.status === "released" ? "ok" : "warn"}>{p.status === "released" ? "Paid" : "Releasing"}</Pill></div>
          </div>
        );
      })}
      {!mine.length && <Empty>No completed trips yet.</Empty>}
    </div>
  );
}
