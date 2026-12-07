import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PageHead } from "../../components/Shell";
import { Anchor, Banknote, Camera, CheckCheck, Lock, PenLine, ScanLine, Sparkles, Truck } from "lucide-react";
import { Empty, Pill, Scanner, SignaturePad, Timeline, samplePhoto, useAct, useToast } from "../../components/ui";
import { RouteView } from "../../components/three/Stage3D";
import { routeFor } from "../../data/views";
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
        <Empty icon={Truck}>No trip running right now. <Link to="/ops/lorries">Open this week's lorry, close bookings and assign a certified lorry</Link> to start one, or look back at <Link to="/ops/ledger">last week's completed trip record</Link>.</Empty>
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
    { who: "Driver", title: "Clean-lorry check", done: !["open", "closed", "assigned"].includes(status) },
    { who: "Driver", title: "Pick up and scan every seal", done: ["in_transit", "arrived", "delivered"].includes(status) },
    { who: "Driver", title: "Lock the door and drive to the port", done: ["in_transit", "arrived", "delivered"].includes(status) },
    { who: "Driver", title: "Arrive at the port", done: ["arrived", "delivered"].includes(status) },
    { who: "Port", title: seals.some((z) => z.status === "broken") ? "Check every seal (1+ broken: pallet held)" : "Check every seal is intact", done: (status === "delivered" || (status === "arrived" && checked === seals.length)) && !seals.some((z) => z.status === "broken") },
    { who: "Port", title: "Sign proof of delivery", done: status === "delivered" },
    { who: "HalalLoop", title: "Pay 85% to the lorry company", done: payout?.status === "released" },
  ];
  const now = steps.findIndex((x) => !x.done);
  const stops = d.stops.length ? d.stops : [...new Set(op.bookingsOf(s, d.id).map((b) => b.smeId))];
  const rv = routeFor(s, d);

  return (
    <div className="stack lg">
      <PageHead title={`Live trip · ${d.code}`} note={`${d.route} · ${op.fmtDate(d.date)} · ${h ? `${h.plate} (${h.name})` : "no lorry yet"} · ${seals.length} pallets`} />

      <RouteView {...rv} height={420} hud={
        <>
          <div className="hud">
            <Pill kind={status === "delivered" && !rv.alert ? "ok" : rv.alert ? "bad" : "orange"}>{rv.alert ? (status === "delivered" ? "Completed with exception" : "Exception raised") : status === "loading" ? `Picking up · stop ${rv.stopIndex + 1} of ${stops.length}` : status === "in_transit" ? "On the highway" : status === "arrived" ? "At Penang Port" : status === "delivered" ? "Delivered" : "Ready to start"}</Pill>
            <span className="pill plain">{loaded}/{seals.length} seals on board</span>
            {d.rejected.length > 0 && <span className="pill warn">{d.rejected.length} unknown pallet refused</span>}
          </div>
          <div className="hud-b"><span className="legend" style={{ background: "rgba(255,255,255,.9)", padding: "4px 8px", borderRadius: 8 }}><span><i style={{ background: "#f2541b" }} />Route driven</span><span><i style={{ background: "#12805c", opacity: .5 }} />Allowed corridor</span><span><i style={{ background: "#7a0e0e" }} />Factory</span></span></div>
        </>} />

      <div className="grid2" style={{ alignItems: "start" }}>
        <div className="stack">
          {(status === "open" || status === "closed") && (
            <div className="card warn">This lorry has no certified lorry assigned yet. <Link to={`/ops/lorries/${d.id}`}>Close bookings & assign a lorry first</Link>.</div>
          )}
          {/* the action for the current step */}
          {status === "assigned" && (
            <div className="card stack">
              <h2 className="row"><Sparkles size={18} /> Clean-lorry check</h2>
              <p className="small">Before the first pickup, {driver} photographs the empty lorry and confirms there are no non-halal goods on board.</p>
              <button className="btn block lg" onClick={() => act((st) => op.cleanCheck(st, d.id, samplePhoto(), driver), "Clean lorry recorded. Head to the first factory.")}><Camera size={18} /> Take clean-lorry photo</button>
            </div>
          )}
          {status === "loading" && (
            <div className="card stack">
              <div className="row between"><h2 className="row"><ScanLine size={18} /> Scan seals at each factory</h2><b className="num">{loaded}/{seals.length}</b></div>
              <p className="small muted">Tap a seal to scan it, or use the camera. Only seals on today's bookings are accepted.</p>
              {stops.map((smeId, i) => {
                const mine = seals.filter((z) => s.bookings.find((b) => b.id === z.bookingId)!.smeId === smeId);
                return (
                  <div key={smeId} className="stack" style={{ gap: 6 }}>
                    <b className="small">Stop {i + 1} · {op.sme(s, smeId).company}{i === rv.stopIndex && !rv.stops[i]?.done ? " (lorry is here)" : ""}</b>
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
                <button className="btn ghost sm" onClick={() => setScanning("pickup")}><Camera size={15} /> Use camera</button>
                <button className="btn ghost sm" onClick={() => stops.forEach((sid) => seals.filter((z) => z.status === "issued" && s.bookings.find((b) => b.id === z.bookingId)?.smeId === sid).forEach((z) => onPickup(z.id)))}><CheckCheck size={15} /> Scan all remaining</button>
                <button className="btn ghost sm" style={{ color: "var(--red)" }} onClick={() => onPickup("HL-9999")}>Try loading a pallet with no booking</button>
              </div>
              <button className="btn maroon block lg" disabled={loaded < seals.length} onClick={() => act((st) => op.lockAndGo(st, d.id, driver), "Door locked. The lorry is on its way to the port.")}><Lock size={18} /> Lock door and leave for the port</button>
              {loaded < seals.length && <p className="tiny muted" style={{ textAlign: "center" }}>Scan the {seals.length - loaded} remaining seal(s) to unlock this.</p>}
            </div>
          )}
          {status === "in_transit" && (
            <div className="card stack">
              <h2 className="row"><Truck size={18} /> On the highway</h2>
              <p className="small">The door stays locked between stops. An unplanned stop or door opening would raise an alert in the control tower.</p>
              <button className="btn block lg" onClick={() => act((st) => op.arrive(st, d.id, driver), "Arrived at Penang Port. The port checks the seals next.")}><Anchor size={18} /> Lorry arrived at the port</button>
            </div>
          )}
          {status === "arrived" && (
            <div className="card stack">
              <div className="row between"><h2 className="row"><Anchor size={18} /> Port checks each seal</h2><b className="num">{checked}/{seals.length}</b></div>
              <div className="stack" style={{ gap: 4 }}>
                {seals.map((z) => (
                  <div key={z.id} className="row between small" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 4 }}>
                    <span className="mono">{z.id}</span>
                    {z.status === "loaded" ? (
                      <span className="row" style={{ gap: 6 }}>
                        <button className="btn green sm" onClick={() => onPort(z.id)}>Intact</button>
                        <button className="btn ghost sm" onClick={() => act((st) => op.portCheck(st, d.id, z.id, false, PORT_PERSON).msg)}>Broken</button>
                      </span>
                    ) : <Pill kind={z.status === "intact" ? "ok" : "bad"}>{z.status === "intact" ? "Intact" : "Broken"}</Pill>}
                  </div>
                ))}
              </div>
              <div className="row wrap">
                <button className="btn ghost sm" onClick={() => setScanning("port")}><Camera size={15} /> Use camera</button>
                <button className="btn ghost sm" onClick={() => seals.filter((z) => z.status === "loaded").forEach((z) => onPort(z.id))}>Mark all remaining intact</button>
              </div>
              <h2 className="row" style={{ marginTop: 8 }}><PenLine size={18} /> Sign proof of delivery</h2>
              <p className="tiny muted">Sign in the box below with your finger or mouse.</p>
              <SignaturePad onChange={setSig} />
              <button className="btn maroon block" disabled={checked < seals.length || !sig} onClick={() => act((st) => op.signDelivery(st, d.id, "Aisyah", sig), "Signed. Every SME's passport now shows delivery.")}>Sign as Aisyah (Penang Port)</button>
              {checked < seals.length ? <p className="tiny muted">Check all seals first.</p> : !sig && <p className="tiny muted">Sign above to enable this button.</p>}
            </div>
          )}
          {rv.alert && ["arrived", "delivered"].includes(status) && (
            <div className="card bad stack small">
              <b>Open exception on this trip</b>
              <span>{s.alerts.filter((x) => x.depId === d.id && x.open && x.level === "bad").map((x) => x.text).join(" ")}</span>
              <button className="btn ghost sm" onClick={() => act((st) => st.alerts.forEach((x) => x.depId === d.id && x.level === "bad" && (x.open = false)), "Exception marked as handled. It stays in the trip record.")}>Mark as handled (exporter and buyer told)</button>
            </div>
          )}
          {status === "delivered" && payout && (
            <div className={`card ${payout.status === "released" ? "ok" : ""} stack`}>
              <h2 className="row"><Banknote size={18} /> Pay the lorry company</h2>
              {payout.status === "held" ? (
                <>
                  <p className="small">The port has signed. Release the lorry company's payment from the money held by the payment partner: 85% of pallet charges{seals.some((z) => z.status === "broken") ? ", minus pallets held for a broken seal" : ", topped up to the RM1,500 floor if the run was small"}.</p>
                  <button className="btn green block" onClick={() => act((st) => op.releasePayout(st, d.id), "Payment released within 48 hours.")}>Release {rm(payout.amount)} to {h?.name}</button>
                </>
              ) : (
                <p className="small">Trip complete. {rm(payout.amount)} paid to {h?.name} on {payout.releasedAt && op.fmtTime(payout.releasedAt)}. Every exporter on this lorry now has a complete trip record to share with their buyer.</p>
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
          <div className="row between"><h2>Trip record</h2><Pill kind="ok">Edits would show</Pill></div>
          <p className="small muted">Each step is written here the moment it happens, newest first.</p>
          <Timeline events={tripEvents(s, d).slice(0, 12)} />
        </div>
      </div>
      {scanning && <Scanner title={scanning === "pickup" ? "Driver: scan a pallet seal" : "Port: scan a seal"} onCode={scanning === "pickup" ? onPickup : onPort} onClose={() => setScanning("")} />}
    </div>
  );
}
