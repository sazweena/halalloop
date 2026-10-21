import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PageHead } from "../../components/Shell";
import { Empty, Pill, Scanner, SignaturePad, Timeline, samplePhoto, useAct, useToast } from "../../components/ui";
import * as op from "../../data/ops";
import { run, useData } from "../../data/store";
import type { Departure, State } from "../../data/types";
import type { LedgerEvent } from "../../lib/ledger";
import { rm } from "../../lib/pricing";

const PORT_PERSON = "Aisyah (Penang Port)";

/** Run one weekly trip end to end. Driver and port steps are labelled with who does them. */
export function Trip() {
  const { id } = useParams();
  const s = useData();
  const d = id
    ? s.departures.find((x) => x.id === id)
    : s.departures.filter((x) => ["assigned", "loading", "in_transit", "arrived"].includes(x.status)).sort((a, b) => a.date - b.date)[0];
  if (!d)
    return (
      <div className="stack lg">
        <PageHead title="Live trip" note="Follow one lorry from the clean-lorry check to the port signature and payout." />
        <Empty>No trip running right now. <Link to="/ops/lorries">Assign a lorry on the load board</Link> to start one.</Empty>
      </div>
    );
  return <TripView d={d} />;
}

/** Ledger events for the whole lorry, newest first, without repeating shared steps. */
function tripEvents(s: State, d: Departure): LedgerEvent[] {
  const seen = new Set<string>();
  const all: LedgerEvent[] = [];
  for (const b of op.bookingsOf(s, d.id))
    for (const e of b.chain) {
      const key = `${e.t}|${e.ts}|${e.d}`;
      if (!seen.has(key)) { seen.add(key); all.push(e); }
    }
  return all.sort((a, b) => b.ts - a.ts);
}

function TripView({ d }: { d: Departure }) {
  const s = useData();
  const act = useAct();
  const toast = useToast();
  const [scanning, setScanning] = useState<"" | "pickup" | "port">("");
  const [sig, setSig] = useState("");
  const h = op.haulierName(s, d);
  const driver = h?.driver ?? "Driver";
  const seals = op.sealsOf(s, d.id);
  const loaded = seals.filter((x) => x.status !== "issued").length;
  const checked = seals.filter((x) => x.status === "intact" || x.status === "broken").length;
  const payout = s.payouts.find((p) => p.depId === d.id);

  const onPickup = useCallback((code: string) => {
    const r = run((st) => op.scanAtPickup(st, d.id, code, driver));
    const res = r.ok ? r.value : { ok: false, msg: r.error };
    toast(res.msg, res.ok ? "ok" : "bad");
  }, [d.id, driver, toast]);
  const onPort = useCallback((code: string) => {
    const r = run((st) => op.portCheck(st, d.id, code, true, PORT_PERSON));
    const res = r.ok ? r.value : { ok: false, msg: r.error };
    toast(res.msg, res.ok ? "ok" : "bad");
  }, [d.id, toast]);

  const status = d.status;
  const steps = [
    { who: "🚛 Driver", title: "Clean-lorry check", done: !["open", "closed", "assigned"].includes(status) },
    { who: "🚛 Driver", title: "Pick up & scan every seal", done: ["in_transit", "arrived", "delivered"].includes(status) },
    { who: "🚛 Driver", title: "Lock door & drive to port", done: ["in_transit", "arrived", "delivered"].includes(status) },
    { who: "🚛 Driver", title: "Arrive at the port", done: ["arrived", "delivered"].includes(status) },
    { who: "⚓ Port", title: "Check every seal is intact", done: status === "delivered" || (status === "arrived" && checked === seals.length) },
    { who: "⚓ Port", title: "Sign proof of delivery", done: status === "delivered" },
    { who: "💸 HalalLoop", title: "Release 85% to the lorry company", done: payout?.status === "released" },
  ];
  const now = steps.findIndex((x) => !x.done);
  const stops = d.stops.length ? d.stops : [...new Set(op.bookingsOf(s, d.id).map((b) => b.smeId))];
  const pos = status === "loading" ? d.stopIndex : status === "in_transit" ? stops.length - 1 : status === "arrived" || status === "delivered" ? stops.length : -1;
  const lineOn = (i: number) => i < pos || (status === "in_transit" && i === stops.length - 1);

  return (
    <div className="stack lg">
      <PageHead title={`Live trip · ${d.code}`} note={`${d.route} · ${op.fmtDate(d.date)} · ${h ? `${h.plate} (${h.name})` : "no lorry yet"} · ${seals.length} pallets`}
        action={<a className="btn ghost sm" href="#/demo/driver" target="_blank" rel="noreferrer">📱 Driver's phone view ↗</a>} />

      {/* route strip */}
      <div className="card">
        <div className="row" style={{ alignItems: "flex-start", gap: 0 }}>
          {[...stops.map((x) => op.sme(s, x).company), "Penang Port"].map((name, i, arr) => (
            <div key={name} className="grow" style={{ textAlign: "center", position: "relative" }}>
              {i < arr.length - 1 && <div style={{ position: "absolute", top: 17, left: "50%", width: "100%", height: 4, background: lineOn(i) ? "var(--orange)" : "#e5e5e5" }} />}
              <div style={{ position: "relative", width: 38, height: 38, margin: "0 auto", borderRadius: "50%", display: "grid", placeItems: "center", fontSize: 18, background: i === pos ? "var(--orange)" : i < pos ? "var(--green-bg)" : "#f0f0f0" }}>
                {i === pos ? "🚛" : i === arr.length - 1 ? "⚓" : "🏭"}
              </div>
              <div className="tiny" style={{ marginTop: 6, fontWeight: 600 }}>{name}</div>
            </div>
          ))}
        </div>
        {status === "in_transit" && <p className="tiny muted" style={{ textAlign: "center", marginTop: 8 }}>🔒 On the highway · door locked · GPS on</p>}
      </div>

      <div className="grid2" style={{ alignItems: "start" }}>
        <div className="stack">
          {(status === "open" || status === "closed") && (
            <div className="card warn">This lorry has no certified lorry assigned yet. <Link to={`/ops/lorries/${d.id}`}>Close bookings & assign a lorry first</Link>.</div>
          )}
          {/* the action for the current step */}
          {status === "assigned" && (
            <div className="card stack">
              <h2>🚛 Step 1 · Clean-lorry check</h2>
              <p className="small">Before the first pickup, {driver} photographs the empty lorry and confirms there are no non-halal goods on board.</p>
              <button className="btn block" onClick={() => act((st) => op.cleanCheck(st, d.id, samplePhoto(), driver), "Clean-lorry check recorded.")}>Record clean-lorry check</button>
            </div>
          )}
          {status === "loading" && (
            <div className="card stack">
              <div className="row between"><h2>🚛 Step 2 · Scan seals at each factory</h2><b>{loaded}/{seals.length}</b></div>
              <p className="small">Tap a seal to scan it (or use the camera). Only seals on today's bookings are accepted.</p>
              {stops.map((smeId, i) => {
                const mine = seals.filter((z) => s.bookings.find((b) => b.id === z.bookingId)!.smeId === smeId);
                return (
                  <div key={smeId} className="stack" style={{ gap: 6 }}>
                    <b className="small">Stop {i + 1} · {op.sme(s, smeId).company}</b>
                    <div className="row wrap" style={{ gap: 6 }}>
                      {mine.map((z) => (
                        <button key={z.id} className={`pill ${z.status === "issued" ? "" : "ok"}`} style={{ border: "none", cursor: "pointer", fontSize: 13, padding: "6px 10px" }} onClick={() => z.status === "issued" && onPickup(z.id)}>
                          {z.status === "issued" ? "▢" : "✓"} <span className="mono">{z.id}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              <div className="row wrap">
                <button className="btn ghost sm" onClick={() => setScanning("pickup")}>📷 Scan with camera</button>
                <button className="btn red sm" onClick={() => onPickup("HL-9999")}>Test: unknown pallet HL-9999</button>
                <button className="btn ghost sm" onClick={() => seals.filter((z) => z.status === "issued").forEach((z) => onPickup(z.id))}>Scan all remaining</button>
              </div>
              <button className="btn maroon block" disabled={loaded < seals.length} onClick={() => act((st) => op.lockAndGo(st, d.id, driver), "Door locked. On the way to the port.")}>🔒 Step 3 · Lock door & drive to port</button>
            </div>
          )}
          {status === "in_transit" && (
            <div className="card stack">
              <h2>🚛 Step 4 · Arrive at the port</h2>
              <p className="small">The door stays locked between stops. An unplanned stop or door opening would raise an alert in the control tower.</p>
              <button className="btn block" onClick={() => act((st) => op.arrive(st, d.id, driver), "Arrived at Penang Port.")}>⚓ Mark arrived at the port</button>
            </div>
          )}
          {status === "arrived" && (
            <div className="card stack">
              <div className="row between"><h2>⚓ Step 5 · Port checks seals</h2><b>{checked}/{seals.length}</b></div>
              <div className="stack" style={{ gap: 4 }}>
                {seals.map((z) => (
                  <div key={z.id} className="row between small" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 4 }}>
                    <span className="mono">{z.id}</span>
                    {z.status === "loaded" ? (
                      <span className="row" style={{ gap: 6 }}>
                        <button className="btn green sm" onClick={() => onPort(z.id)}>Intact</button>
                        <button className="btn ghost sm" onClick={() => act((st) => op.portCheck(st, d.id, z.id, false, PORT_PERSON).msg)}>Broken</button>
                      </span>
                    ) : <Pill kind={z.status === "intact" ? "ok" : "bad"}>{z.status === "intact" ? "Intact ✓" : "Broken ✕"}</Pill>}
                  </div>
                ))}
              </div>
              <div className="row wrap">
                <button className="btn ghost sm" onClick={() => setScanning("port")}>📷 Scan with camera</button>
                <button className="btn ghost sm" onClick={() => seals.filter((z) => z.status === "loaded").forEach((z) => onPort(z.id))}>Mark all remaining intact</button>
              </div>
              <h2 style={{ marginTop: 8 }}>⚓ Step 6 · Sign proof of delivery</h2>
              <SignaturePad onChange={setSig} />
              <button className="btn maroon block" disabled={checked < seals.length || !sig} onClick={() => act((st) => op.signDelivery(st, d.id, "Aisyah", sig), "Signed. Every SME's passport now shows delivery.")}>✍️ Sign as Aisyah (port)</button>
              {checked < seals.length && <p className="tiny muted">Check all seals first.</p>}
            </div>
          )}
          {status === "delivered" && payout && (
            <div className={`card ${payout.status === "released" ? "ok" : ""} stack`}>
              <h2>💸 Step 7 · Pay the lorry company</h2>
              {payout.status === "held" ? (
                <>
                  <p className="small">The port has signed. Release the lorry company's 85% from the money held by the payment partner.</p>
                  <button className="btn green block" onClick={() => act((st) => op.releasePayout(st, d.id), "Payment released within 48 hours.")}>Release {rm(payout.amount)} to {h?.name}</button>
                </>
              ) : (
                <p className="small">✓ Trip complete. {rm(payout.amount)} paid to {h?.name} on {payout.releasedAt && op.fmtTime(payout.releasedAt)}. Every SME on this lorry has a complete Halal Passport.</p>
              )}
            </div>
          )}
          <div className="steps">
            {steps.map((x, i) => (
              <div key={x.title} className={`step ${x.done ? "done" : i === now ? "now" : ""}`}>
                <span className="gnum" style={{ background: x.done ? "var(--green)" : i === now ? "var(--orange)" : "#eee", color: x.done || i === now ? "#fff" : "#333" }}>{x.done ? "✓" : i + 1}</span>
                <b>{x.title}</b>
                <span className="who">{x.who}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card stack">
          <div className="row between"><h2>Live halal ledger</h2><Pill kind="ok">tamper-evident</Pill></div>
          <p className="small muted">Every step above is written here the moment it happens, newest first.</p>
          <Timeline events={tripEvents(s, d).slice(0, 12)} />
        </div>
      </div>
      {scanning && <Scanner title={scanning === "pickup" ? "Driver: scan a pallet seal" : "Port: scan a seal"} onCode={scanning === "pickup" ? onPickup : onPort} onClose={() => setScanning("")} />}
    </div>
  );
}
