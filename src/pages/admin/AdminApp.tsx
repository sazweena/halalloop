import { useState } from "react";
import { Link, NavLink, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { Empty, FillBar, Pill, Stat, Timeline, useAct } from "../../components/ui";
import * as op from "../../data/ops";
import { BOOKING_STATUS, usePassportLink } from "../../data/passport";
import { ROUTE } from "../../data/seed";
import { logout, resetDemo, useData } from "../../data/store";
import type { Departure, State } from "../../data/types";
import { firstBroken } from "../../lib/ledger";
import { BOOKING_FEE, COMMISSION_RATE, HALAL_READY_FEE, HALAL_READY_PARTNER_SHARE, PRICE_PER_PALLET, rm, tripEconomics } from "../../lib/pricing";

const DEP_STATUS: Record<Departure["status"], [string, string]> = {
  open: ["Taking bookings", "info"],
  closed: ["Closed · needs a lorry", "warn"],
  assigned: ["Lorry assigned", "orange"],
  loading: ["Picking up", "orange"],
  in_transit: ["On the road", "orange"],
  arrived: ["At the port", "warn"],
  delivered: ["Delivered", "ok"],
};

function revenue(s: State) {
  const live = s.bookings.filter((b) => b.status !== "unpaid" && b.status !== "cancelled");
  const pallets = live.reduce((n, b) => n + b.pallets, 0);
  const commission = pallets * PRICE_PER_PALLET * COMMISSION_RATE;
  const fees = live.length * BOOKING_FEE;
  const halalReady = s.smes.filter((x) => x.halalReady?.paid).length * (HALAL_READY_FEE - HALAL_READY_PARTNER_SHARE);
  return { pallets, bookings: pallets * PRICE_PER_PALLET + fees, commission, fees, halalReady, total: commission + fees + halalReady };
}

export default function AdminApp() {
  const s = useData();
  const nav = useNavigate();
  const pending = s.smes.filter((x) => x.status === "pending").length;
  const alerts = s.alerts.filter((a) => a.open).length;
  const toRelease = s.payouts.filter((p) => p.status === "held").length;
  const links: [string, string, string, number][] = [
    ["/admin", "📊", "Overview", alerts],
    ["/admin/lorries", "🚛", "Lorries & routes", 0],
    ["/admin/smes", "🏭", "SMEs", pending],
    ["/admin/hauliers", "🪪", "Lorry companies", 0],
    ["/admin/payouts", "💸", "Payouts", toRelease],
    ["/admin/ledger", "⛓", "Halal ledger", 0],
    ["/admin/settings", "⚙️", "Settings", 0],
  ];
  return (
    <div className="admin">
      <nav className="side">
        <div className="row brand" style={{ padding: "4px 8px 16px" }}>
          <img src="./logo.png" alt="" width={36} height={36} style={{ background: "#fff", borderRadius: 9, padding: 2 }} />
          <div><b>HalalLoop</b><div className="tiny" style={{ opacity: 0.8 }}>Operations console</div></div>
        </div>
        {links.map(([to, icon, label, badge]) => (
          <NavLink key={to} to={to} end={to === "/admin"}>
            <span aria-hidden>{icon}</span>{label}{badge > 0 && <span className="badge">{badge}</span>}
          </NavLink>
        ))}
        <div className="foot" style={{ marginTop: "auto", padding: 8 }}>
          <button className="btn ghost sm block" onClick={() => { logout(); nav("/login"); }}>Log out</button>
        </div>
      </nav>
      <main className="main">
        <Routes>
          <Route index element={<Overview />} />
          <Route path="lorries" element={<Lorries />} />
          <Route path="lorries/:id" element={<LorryDetail />} />
          <Route path="smes" element={<Smes />} />
          <Route path="hauliers" element={<Hauliers />} />
          <Route path="payouts" element={<Payouts />} />
          <Route path="ledger" element={<Ledger />} />
          <Route path="settings" element={<Settings />} />
        </Routes>
      </main>
    </div>
  );
}

function Overview() {
  const s = useData();
  const act = useAct();
  const r = revenue(s);
  const active = s.departures.filter((d) => d.status !== "delivered").sort((a, b) => a.date - b.date);
  const delivered = s.departures.filter((d) => d.status === "delivered");
  const avgFill = delivered.length ? delivered.reduce((n, d) => n + op.palletsOn(s, d.id), 0) / (delivered.length * 14) : 0;
  const broken = s.seals.filter((x) => x.status === "broken").length;
  return (
    <div className="stack lg">
      <div className="row between wrap">
        <div><h1>Good day, Ops team</h1><p className="muted small">Live view of the HalalLoop network (demo data).</p></div>
        <Link to="/admin/lorries" className="btn">Manage this week's lorries</Link>
      </div>
      <div className="grid4">
        <Stat v={s.smes.filter((x) => x.status === "approved").length} l="active certified SMEs" />
        <Stat v={`${Math.round(avgFill * 100)}%`} l="average lorry fill (delivered)" />
        <Stat v={rm(r.bookings)} l="total bookings to date" />
        <Stat v={rm(r.total)} l="HalalLoop revenue (15% + fees + Halal-Ready)" color="var(--green)" />
        <Stat v={broken} l="halal breaches (broken seals)" color={broken ? "var(--red)" : "var(--green)"} />
        <Stat v={s.smes.filter((x) => x.status === "pending").length} l="SMEs waiting for approval" />
      </div>
      <div className="grid2" style={{ alignItems: "start" }}>
        <div className="card stack">
          <h2>Live lorries</h2>
          {!active.length && <p className="muted small">No active lorries.</p>}
          {active.map((d) => (
            <Link key={d.id} to={`/admin/lorries/${d.id}`} className="stack" style={{ textDecoration: "none", color: "inherit", gap: 6, borderBottom: "1px solid var(--line)", paddingBottom: 10 }}>
              <div className="row between"><b>{d.code} · {op.fmtDate(d.date)}</b><Pill kind={DEP_STATUS[d.status][1]}>{DEP_STATUS[d.status][0]}</Pill></div>
              <FillBar others={op.palletsOn(s, d.id)} />
            </Link>
          ))}
        </div>
        <div className="card stack">
          <h2>Alerts</h2>
          {!s.alerts.length && <p className="muted small">All clear.</p>}
          {s.alerts.slice(0, 8).map((a) => (
            <div key={a.id} className={`card ${a.level === "bad" ? "bad" : a.level === "warn" ? "warn" : ""} row between small`} style={{ boxShadow: "none", opacity: a.open ? 1 : 0.55 }}>
              <div><b>{a.level === "bad" ? "⛔ " : "ℹ️ "}{a.text}</b><div className="tiny muted">{op.fmtTime(a.ts)} · {op.dep(s, a.depId).code}</div></div>
              {a.open && <button className="btn ghost sm" onClick={() => act((st) => op.resolveAlert(st, a.id))}>Done</button>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Lorries() {
  const s = useData();
  const act = useAct();
  const nav = useNavigate();
  const deps = [...s.departures].sort((a, b) => b.date - a.date);
  return (
    <div className="stack lg">
      <div className="row between wrap">
        <div><h1>Lorries & routes</h1><p className="muted small">Each weekly lorry: take bookings → close → assign a certified lorry → track → pay out.</p></div>
        <button className="btn" onClick={() => { const r = act((st) => op.openDeparture(st, ROUTE), "New weekly lorry opened for bookings."); if (r) nav(`/admin/lorries/${r.value.id}`); }}>+ Open next week's lorry</button>
      </div>
      <div className="card tablewrap">
        <table className="t">
          <thead><tr><th>Lorry</th><th>Departure</th><th>Route</th><th>Fill</th><th>Lorry company</th><th>Status</th></tr></thead>
          <tbody>
            {deps.map((d) => (
              <tr key={d.id} style={{ cursor: "pointer" }} onClick={() => nav(`/admin/lorries/${d.id}`)}>
                <td><b>{d.code}</b></td>
                <td>{op.fmtDate(d.date)}</td>
                <td className="small">{d.route}</td>
                <td>{op.palletsOn(s, d.id)}/14</td>
                <td className="small">{op.haulierName(s, d)?.plate ?? "—"}</td>
                <td><Pill kind={DEP_STATUS[d.status][1]}>{DEP_STATUS[d.status][0]}</Pill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LorryDetail() {
  const { id } = useParams();
  const s = useData();
  const act = useAct();
  const d = s.departures.find((x) => x.id === id);
  const [hId, setHId] = useState(s.hauliers[0]?.id ?? "");
  if (!d) return <Empty>Lorry not found.</Empty>;
  const bs = op.bookingsOf(s, d.id);
  const paid = bs.filter((b) => b.status !== "unpaid");
  const pallets = op.palletsOn(s, d.id);
  const econ = tripEconomics(paid.reduce((n, b) => n + b.pallets, 0), paid.length);
  const h = op.haulierName(s, d);
  const payout = s.payouts.find((p) => p.depId === d.id);
  const steps: Departure["status"][] = ["open", "closed", "assigned", "loading", "in_transit", "arrived", "delivered"];
  const at = steps.indexOf(d.status);

  return (
    <div className="stack lg">
      <Link to="/admin/lorries" className="small">← All lorries</Link>
      <div className="row between wrap">
        <div><h1>{d.code}</h1><p className="muted small">{d.route} · departs {op.fmtTime(d.date)} · bookings close {op.fmtTime(d.cutoff)}</p></div>
        <Pill kind={DEP_STATUS[d.status][1]}>{DEP_STATUS[d.status][0]}</Pill>
      </div>
      <div className="row" style={{ gap: 4 }}>
        {["Bookings", "Closed", "Lorry", "Pickup", "Road", "Port", "Delivered"].map((t, i) => (
          <div key={t} className="grow" style={{ textAlign: "center" }}>
            <div style={{ height: 6, borderRadius: 4, background: i <= at ? "var(--orange)" : "#e5e5e5" }} />
            <div className="tiny" style={{ marginTop: 4 }}>{t}</div>
          </div>
        ))}
      </div>

      <div className="grid2" style={{ alignItems: "start" }}>
        <div className="stack">
          <div className="card stack">
            <h2>Next action</h2>
            {d.status === "open" && (
              <>
                <FillBar others={pallets} />
                <p className="small">Close bookings to plan one pickup round. Unpaid bookings are released.</p>
                <button className="btn block" onClick={() => act((st) => op.closeBookings(st, d.id), "Bookings closed and route planned.")}>Close bookings & plan route</button>
              </>
            )}
            {(d.status === "closed" || d.status === "assigned") && (
              <>
                <label className="field">Assign a halal-certified lorry
                  <select className="input" value={hId} onChange={(e) => setHId(e.target.value)}>
                    {s.hauliers.map((x) => <option key={x.id} value={x.id}>{x.plate} · {x.name} · MS 2400 to {op.fmtDateY(x.expiry)}</option>)}
                  </select>
                </label>
                <button className="btn block" onClick={() => act((st) => op.assignLorry(st, d.id, hId), "Lorry assigned. The driver can see the run now.")}>{d.status === "assigned" ? "Change lorry" : "Assign lorry"}</button>
                {h && <div className="card ok small">Assigned: <b>{h.plate}</b> · {h.name} · driver {h.driver}</div>}
              </>
            )}
            {["loading", "in_transit", "arrived"].includes(d.status) && <p className="small">Run in progress with <b>{h?.plate}</b>. Updates appear here live as the driver and port scan.</p>}
            {d.status === "delivered" && payout && (
              <>
                <div className="card ok small">Delivered and signed by {d.pod?.name} at {d.pod && op.fmtTime(d.pod.at)}.</div>
                {payout.status === "held" ? (
                  <button className="btn green block" onClick={() => act((st) => op.releasePayout(st, d.id), "Payment released to the lorry company.")}>Release {rm(payout.amount)} to {h?.name}</button>
                ) : <Pill kind="ok">Lorry company paid {rm(payout.amount)} on {payout.releasedAt && op.fmtTime(payout.releasedAt)}</Pill>}
              </>
            )}
          </div>
          <div className="card stack">
            <h2>Money on this trip</h2>
            <div className="row between small"><span>SMEs paid for pallets ({econ.bookings / PRICE_PER_PALLET} × RM{PRICE_PER_PALLET})</span><b>{rm(econ.bookings)}</b></div>
            <div className="row between small"><span>Lorry company (85%, within 48 h)</span><b>{rm(econ.haulier)}</b></div>
            <div className="row between small"><span>HalalLoop commission (15%)</span><b>{rm(econ.commission)}</b></div>
            <div className="row between small"><span>Booking fees ({paid.length} SMEs × RM{BOOKING_FEE})</span><b>{rm(econ.fees)}</b></div>
            <div className="row between small"><span>Payment, insurance & seals</span><b>−{rm(econ.costs)}</b></div>
            <div className="row between" style={{ borderTop: "1px solid var(--line)", paddingTop: 8 }}><b>What HalalLoop keeps</b><b style={{ color: "var(--green)" }}>{rm(econ.keep)}</b></div>
          </div>
        </div>
        <div className="stack">
          <div className="card stack">
            <h2>Pickup route & bookings</h2>
            {!bs.length && <p className="muted small">No bookings yet.</p>}
            {(d.stops.length ? d.stops : [...new Set(bs.map((b) => b.smeId))]).map((smeId, i) => {
              const b = bs.find((x) => x.smeId === smeId)!;
              const seals = b.sealIds.map((sid) => s.seals.find((x) => x.id === sid)!);
              return (
                <div key={smeId} className="row" style={{ alignItems: "flex-start", borderBottom: "1px solid var(--line)", paddingBottom: 8 }}>
                  <span className="pill info">{d.stops.length ? `Stop ${i + 1}` : "Booked"}</span>
                  <div className="grow">
                    <b>{op.sme(s, smeId).company}</b>
                    <div className="tiny muted">{b.pallets} pallets · {rm(b.total)} · {seals.filter((x) => x.status !== "issued").length}/{seals.length} seals scanned</div>
                  </div>
                  <Pill kind={BOOKING_STATUS[b.status][1]}>{BOOKING_STATUS[b.status][0]}</Pill>
                </div>
              );
            })}
          </div>
          {d.cleanPhoto && (
            <div className="card stack">
              <h2>Clean-lorry photo</h2>
              {d.cleanPhoto.startsWith("data:") ? <img src={d.cleanPhoto} alt="Clean lorry" style={{ width: "100%", borderRadius: 10 }} /> : <p className="small muted">Photo stored with the trip record.</p>}
            </div>
          )}
          {d.rejected.length > 0 && <div className="card bad small">⛔ Refused at pickup: <span className="mono">{d.rejected.join(", ")}</span></div>}
          {d.pod?.signature.startsWith("data:") && (
            <div className="card stack"><h2>Proof of delivery</h2><img src={d.pod.signature} alt="Signature" style={{ maxHeight: 100 }} /><div className="small">{d.pod.name} · {op.fmtTime(d.pod.at)}</div></div>
          )}
        </div>
      </div>
    </div>
  );
}

function Smes() {
  const s = useData();
  const act = useAct();
  const [tab, setTab] = useState<"all" | "pending" | "halal_ready">("all");
  const list = s.smes.filter((x) => tab === "all" || x.status === tab);
  return (
    <div className="stack lg">
      <h1>SMEs</h1>
      <div className="row wrap">
        {(["all", "pending", "halal_ready"] as const).map((t) => (
          <button key={t} className={`btn sm ${tab === t ? "" : "ghost"}`} onClick={() => setTab(t)}>
            {{ all: "All", pending: "Waiting for approval", halal_ready: "Halal-Ready" }[t]} ({s.smes.filter((x) => t === "all" || x.status === t).length})
          </button>
        ))}
      </div>
      <div className="card tablewrap">
        <table className="t">
          <thead><tr><th>Company</th><th>Product</th><th>JAKIM certificate</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {list.map((x) => (
              <tr key={x.id}>
                <td><b>{x.company}</b><div className="tiny muted">{x.owner} · {x.park}</div></td>
                <td className="small">{x.product}</td>
                <td className="small"><span className="mono">{x.certNo || "—"}</span>{x.certExpiry > 0 && <div className="tiny muted">to {op.fmtDateY(x.certExpiry)}</div>}</td>
                <td>
                  <Pill kind={{ approved: "ok", pending: "warn", rejected: "bad", halal_ready: "orange" }[x.status]}>
                    {{ approved: "Verified", pending: "Check certificate", rejected: "Rejected", halal_ready: x.halalReady?.paid ? "Halal-Ready · training" : "Halal-Ready · not paid" }[x.status]}
                  </Pill>
                </td>
                <td style={{ whiteSpace: "nowrap" }}>
                  {x.status === "pending" && (
                    <span className="row" style={{ gap: 6 }}>
                      <a className="btn ghost sm" href="https://www.halal.gov.my" target="_blank" rel="noreferrer">Check on JAKIM ↗</a>
                      <button className="btn green sm" onClick={() => act((st) => op.setSmeStatus(st, x.id, "approved"), `${x.company} verified. They can book now.`)}>Approve</button>
                      <button className="btn ghost sm" onClick={() => act((st) => op.setSmeStatus(st, x.id, "rejected"), "Marked as not verified.")}>Reject</button>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="tiny muted">HalalLoop checks certificates on JAKIM's public directory before an SME can book. We never issue halal certificates.</p>
    </div>
  );
}

function Hauliers() {
  const s = useData();
  const now = Date.now();
  return (
    <div className="stack lg">
      <h1>Lorry companies</h1>
      <p className="muted small">Only MS 2400-certified (halal transport) lorry companies can be assigned. Expiring certificates are blocked automatically.</p>
      <div className="card tablewrap">
        <table className="t">
          <thead><tr><th>Company</th><th>Lorry</th><th>Driver</th><th>MS 2400 certificate</th><th>Trips</th></tr></thead>
          <tbody>
            {s.hauliers.map((h) => {
              const soon = h.expiry - now < 30 * 86_400_000;
              return (
                <tr key={h.id}>
                  <td><b>{h.name}</b></td>
                  <td className="mono">{h.plate}</td>
                  <td>{h.driver}</td>
                  <td><span className="mono small">{h.ms2400}</span> <Pill kind={soon ? "warn" : "ok"}>{soon ? "Expires " : "Valid to "}{op.fmtDateY(h.expiry)}</Pill></td>
                  <td>{s.departures.filter((d) => d.haulierId === h.id && d.status === "delivered").length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Payouts() {
  const s = useData();
  const act = useAct();
  return (
    <div className="stack lg">
      <h1>Payouts to lorry companies</h1>
      <p className="muted small">SME payments are held by the payment partner and released (85%) only after the port signs for the load.</p>
      {!s.payouts.length && <Empty>No payouts yet.</Empty>}
      {s.payouts.map((p) => {
        const d = op.dep(s, p.depId);
        const h = s.hauliers.find((x) => x.id === p.haulierId);
        return (
          <div key={p.depId} className="card row between wrap">
            <div><b>{d.code} · {h?.name}</b><div className="small muted">{op.fmtDate(d.date)} · {op.palletsOn(s, d.id)} pallets</div></div>
            <div className="row">
              <b style={{ fontSize: 18 }}>{rm(p.amount)}</b>
              {p.status === "held" ? <button className="btn green sm" onClick={() => act((st) => op.releasePayout(st, d.id), "Payment released.")}>Release</button> : <Pill kind="ok">Paid {p.releasedAt && op.fmtDate(p.releasedAt)}</Pill>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Ledger() {
  const s = useData();
  const live = s.bookings.filter((b) => b.status !== "cancelled" && b.chain.length);
  const [id, setId] = useState(live[0]?.id ?? "");
  const b = live.find((x) => x.id === id);
  const link = usePassportLink(s, b);
  return (
    <div className="stack lg">
      <h1>Halal ledger</h1>
      <p className="muted small">Every check is written to a tamper-evident chain: each step carries the fingerprint (SHA-256 hash) of the one before, so no one, including us, can quietly change history.</p>
      <select className="input" value={id} onChange={(e) => setId(e.target.value)} style={{ maxWidth: 520 }}>
        {live.map((x) => <option key={x.id} value={x.id}>{x.code} · {op.sme(s, x.smeId).company} · {op.fmtDate(op.dep(s, x.depId).date)}</option>)}
      </select>
      {b && (
        <div className="grid2" style={{ alignItems: "start" }}>
          <div className="card stack">
            <div className="row between"><h2>{b.chain.length} recorded steps</h2><Pill kind={firstBroken(b.chain) === -1 ? "ok" : "bad"}>{firstBroken(b.chain) === -1 ? "Chain intact" : "Chain broken"}</Pill></div>
            <Timeline events={b.chain} />
          </div>
          <div className="card stack">
            <h2>Public passport</h2>
            <p className="small muted">What the buyer sees when they scan the QR.</p>
            {link && <a className="btn ghost" href={link} target="_blank" rel="noreferrer">Open public passport ↗</a>}
            <div className="tiny muted mono" style={{ wordBreak: "break-all" }}>Latest fingerprint: {b.chain[b.chain.length - 1].hash}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function Settings() {
  const act = useAct();
  return (
    <div className="stack lg">
      <h1>Settings</h1>
      <div className="card stack">
        <h2>Demo data</h2>
        <p className="small">Put every account, booking and lorry back to the starting demo week (two SMEs booked on this week's lorry, last week's trip delivered).</p>
        <button className="btn red" onClick={() => { if (confirm("Reset all demo data?")) { resetDemo(); act(() => null, "Demo data reset."); } }}>Reset demo data</button>
      </div>
      <div className="card stack small">
        <h2>Going live</h2>
        <p>This build stores data in the browser so it works offline. Production swaps the storage adapter (<span className="mono">src/data/store.ts</span>) for a cloud database and real sign-in; every screen and rule stays the same.</p>
        <p>Payments are simulated here; production uses a licensed payment partner holding funds until delivery.</p>
      </div>
    </div>
  );
}
