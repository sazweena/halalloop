import { useState } from "react";
import { Link, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { Empty, FillBar, MobileShell, Modal, Pill, QR, Stat, Timeline, useAct, useToast } from "../../components/ui";
import * as op from "../../data/ops";
import { BOOKING_STATUS, usePassportLink } from "../../data/passport";
import { useData, useUser } from "../../data/store";
import type { Booking, Sme } from "../../data/types";
import { HALAL_READY_FEE, LORRY_CAPACITY, OWN_LORRY_PER_PALLET, PRICE_PER_PALLET, quote, rm } from "../../lib/pricing";

const TABS = [
  { to: "/sme", icon: "🏠", label: "Home" },
  { to: "/sme/book", icon: "📦", label: "Book" },
  { to: "/sme/shipments", icon: "🚚", label: "Shipments" },
  { to: "/sme/account", icon: "🛡️", label: "Certificate" },
];

function useMe() {
  const s = useData();
  const user = useUser()!;
  const me = s.smes.find((x) => x.id === user.smeId)!;
  const mine = s.bookings.filter((b) => b.smeId === me.id && b.status !== "cancelled").sort((a, b) => b.created - a.created);
  return { s, me, mine };
}

export default function SmeApp() {
  return (
    <MobileShell tabs={TABS} roleLabel="SME app">
      <Routes>
        <Route index element={<Home />} />
        <Route path="book" element={<Book />} />
        <Route path="shipments" element={<Shipments />} />
        <Route path="shipments/:id" element={<Shipment />} />
        <Route path="account" element={<Account />} />
      </Routes>
    </MobileShell>
  );
}

function CertBanner({ me }: { me: Sme }) {
  if (me.status === "approved") return null;
  if (me.status === "pending")
    return <div className="card warn small">⏳ <b>Certificate under review.</b> Our team is checking <span className="mono">{me.certNo}</span> on JAKIM's system. You can book once it's verified.</div>;
  if (me.status === "rejected")
    return <div className="card bad small">✕ <b>Certificate could not be verified.</b> Please check the number in <Link to="/sme/account">Certificate</Link>.</div>;
  return <div className="card warn small">🎓 <b>You're in the Halal-Ready programme.</b> Finish it in <Link to="/sme/account">Certificate</Link> to start booking.</div>;
}

function Home() {
  const { s, me, mine } = useMe();
  const open = s.departures.filter((d) => d.status === "open").sort((a, b) => a.date - b.date)[0];
  const active = mine.find((b) => b.status !== "delivered");
  const saved = mine.filter((b) => b.status !== "unpaid").reduce((n, b) => n + b.pallets * (OWN_LORRY_PER_PALLET - PRICE_PER_PALLET), 0);
  const onOpen = open ? op.bookingsOf(s, open.id).find((b) => b.smeId === me.id) : undefined;
  return (
    <div className="stack lg">
      <div>
        <p className="muted small">Assalamualaikum,</p>
        <h1>{me.owner}</h1>
        <p className="small muted">{me.company} · {me.park}</p>
      </div>
      <CertBanner me={me} />
      {open && (
        <div className="card stack">
          <div className="row between">
            <div>
              <div className="tiny muted">Next shared lorry</div>
              <h2>{op.fmtDate(open.date)} · 7:30 AM</h2>
              <div className="small muted">{open.route}</div>
            </div>
            <Pill kind="ok">Halal-certified</Pill>
          </div>
          <FillBar others={op.palletsOn(s, open.id) - (onOpen?.pallets ?? 0)} mine={onOpen?.pallets ?? 0} />
          <div className="tiny muted">Bookings close {op.fmtTime(open.cutoff)}</div>
          {onOpen ? (
            <Link to={`/sme/shipments/${onOpen.id}`} className="btn ghost block">View your booking ({onOpen.pallets} pallets)</Link>
          ) : (
            <Link to="/sme/book" className={`btn block ${me.status !== "approved" ? "noclick" : ""}`} aria-disabled={me.status !== "approved"}>Book pallet space</Link>
          )}
        </div>
      )}
      <div className="grid4">
        <Stat v={rm(saved)} l="saved vs your own half-empty lorry" color="var(--green)" />
        <Stat v={mine.filter((b) => b.status === "delivered").length} l="trips delivered with proof" />
      </div>
      {active && (
        <Link to={`/sme/shipments/${active.id}`} className="card row" style={{ textDecoration: "none", color: "inherit" }}>
          <span style={{ fontSize: 28 }}>🚚</span>
          <div className="grow">
            <b>{active.code} · {active.pallets} pallets</b>
            <div className="small muted">{op.fmtDate(op.dep(s, active.depId).date)}</div>
          </div>
          <Pill kind={BOOKING_STATUS[active.status][1]}>{BOOKING_STATUS[active.status][0]}</Pill>
        </Link>
      )}
    </div>
  );
}

function Book() {
  const { s, me } = useMe();
  const act = useAct();
  const nav = useNavigate();
  const opens = s.departures.filter((d) => d.status === "open").sort((a, b) => a.date - b.date);
  const [depId, setDepId] = useState(opens[0]?.id ?? "");
  const [n, setN] = useState(4);
  const d = opens.find((x) => x.id === depId);
  if (!d) return <Empty>No lorries are open for booking right now.</Empty>;
  const used = op.palletsOn(s, d.id);
  const space = LORRY_CAPACITY - used;
  const q = quote(n);
  const already = op.bookingsOf(s, d.id).find((b) => b.smeId === me.id);

  const submit = () => {
    const r = act((st) => op.book(st, me.id, d.id, n), "Booked. Now pay to lock your space.");
    if (r) nav(`/sme/shipments/${r.value.id}?pay=1`);
  };

  return (
    <div className="stack lg">
      <h1>Book pallet space</h1>
      <CertBanner me={me} />
      <div className="card stack">
        <label className="field">
          Route & departure
          <select className="input" value={depId} onChange={(e) => setDepId(e.target.value)}>
            {opens.map((o) => <option key={o.id} value={o.id}>{o.route} · {op.fmtDate(o.date)}</option>)}
          </select>
        </label>
        <div className="tiny muted">Bookings close {op.fmtTime(d.cutoff)} · one pickup round, then straight to the port.</div>
        <div>
          <div className="field" style={{ marginBottom: 6 }}>How many pallets?</div>
          <div className="row">
            <button className="btn ghost" aria-label="Fewer pallets" onClick={() => setN(Math.max(1, n - 1))}>−</button>
            <div style={{ fontSize: 34, fontWeight: 800, minWidth: 60, textAlign: "center" }}>{n}</div>
            <button className="btn ghost" aria-label="More pallets" onClick={() => setN(Math.min(6, space, n + 1))}>+</button>
            <span className="small muted">{space} spaces left</span>
          </div>
        </div>
        <FillBar others={used} mine={Math.min(n, space)} />
      </div>
      <div className="card stack">
        <h2>Your price</h2>
        <div className="row between"><span>{n} pallets × {rm(PRICE_PER_PALLET)}</span><b>{rm(q.palletTotal)}</b></div>
        <div className="row between"><span>Weekly booking fee</span><b>{rm(q.bookingFee)}</b></div>
        <div className="row between"><span>Halal handling, seals & proof</span><Pill kind="ok">Included</Pill></div>
        <hr style={{ border: 0, borderTop: "1px solid var(--line)", width: "100%" }} />
        <div className="row between" style={{ fontSize: 20 }}><b>Total</b><b>{rm(q.total)}</b></div>
        <div className="card ok small">You save <b>{rm(q.saving)}</b> ({Math.round(q.savingPct * 100)}%) compared with {rm(q.ownLorry)} on your own half-empty lorry.</div>
        <p className="tiny muted">One fixed price, shown before you book. No hidden fees.</p>
      </div>
      {already ? (
        <Link className="btn ghost block" to={`/sme/shipments/${already.id}`}>You already booked this lorry · view booking</Link>
      ) : (
        <button className="btn block" disabled={me.status !== "approved" || space < 1} onClick={submit}>Book {n} pallets · {rm(q.total)}</button>
      )}
    </div>
  );
}

function Shipments() {
  const { s, mine } = useMe();
  return (
    <div className="stack lg">
      <h1>My shipments</h1>
      {!mine.length && <Empty>No shipments yet. <Link to="/sme/book">Book your first pallets</Link>.</Empty>}
      {mine.map((b) => (
        <Link key={b.id} to={`/sme/shipments/${b.id}`} className="card row" style={{ textDecoration: "none", color: "inherit" }}>
          <div className="grow">
            <b className="mono">{b.code}</b>
            <div className="small muted">{op.fmtDate(op.dep(s, b.depId).date)} · {b.pallets} pallets · {rm(b.total)}</div>
          </div>
          <Pill kind={BOOKING_STATUS[b.status][1]}>{BOOKING_STATUS[b.status][0]}</Pill>
        </Link>
      ))}
    </div>
  );
}

function PayModal({ b, onClose }: { b: Booking; onClose: () => void }) {
  const act = useAct();
  const [method, setMethod] = useState("FPX online banking");
  return (
    <Modal title="Pay securely" onClose={onClose}>
      <div className="card soft row between"><span>{b.pallets} pallets + booking fee</span><b style={{ fontSize: 20 }}>{rm(b.total)}</b></div>
      {["FPX online banking", "DuitNow QR", "Islamic pay-later partner"].map((m) => (
        <label key={m} className="card row" style={{ cursor: "pointer" }}>
          <input type="radio" name="pm" checked={method === m} onChange={() => setMethod(m)} /> {m}
        </label>
      ))}
      <p className="small muted">Your money is held by a licensed payment partner and only released to the lorry company after the port signs for your goods.</p>
      <div className="demo-note">Demo mode: no real money moves.</div>
      <button className="btn green block" onClick={() => act((s) => op.pay(s, b.id), "Paid. Your halal seal numbers are ready.") && onClose()}>Pay {rm(b.total)}</button>
    </Modal>
  );
}

function Shipment() {
  const { id } = useParams();
  const { s, mine } = useMe();
  const act = useAct();
  const toast = useToast();
  const b = mine.find((x) => x.id === id) ?? s.bookings.find((x) => x.id === id);
  const [paying, setPaying] = useState(new URLSearchParams(location.hash.split("?")[1]).get("pay") === "1");
  const link = usePassportLink(s, b);
  if (!b) return <Empty>Shipment not found.</Empty>;
  const d = op.dep(s, b.depId);
  const h = op.haulierName(s, d);
  const [label, kind] = BOOKING_STATUS[b.status];

  return (
    <div className="stack lg">
      <Link to="/sme/shipments" className="small noprint">← All shipments</Link>
      <div className="row between">
        <div>
          <h1 className="mono" style={{ fontSize: 22 }}>{b.code}</h1>
          <div className="small muted">{d.route} · {op.fmtDate(d.date)}</div>
        </div>
        <Pill kind={kind}>{label}</Pill>
      </div>
      {b.status === "unpaid" && (
        <div className="card warn stack">
          <b>Pay to lock your {b.pallets} pallet spaces</b>
          <div className="row">
            <button className="btn green grow" onClick={() => setPaying(true)}>Pay {rm(b.total)}</button>
            <button className="btn ghost" onClick={() => act((st) => op.cancel(st, b.id), "Booking cancelled.")}>Cancel</button>
          </div>
        </div>
      )}
      {paying && b.status === "unpaid" && <PayModal b={b} onClose={() => setPaying(false)} />}
      <div className="grid4">
        <Stat v={b.pallets} l="pallets" />
        <Stat v={rm(b.total)} l="paid (fixed price)" />
        <Stat v={h ? h.plate : "—"} l={h ? "halal-certified lorry" : "lorry assigned after cut-off"} />
      </div>

      {b.sealIds.length > 0 && (
        <div className="card stack">
          <div className="row between">
            <h2>Halal seal tags</h2>
            <button className="btn ghost sm noprint" onClick={() => window.print()}>🖨 Print</button>
          </div>
          <p className="small muted">Wrap each pallet and stick one numbered seal on it. The driver scans these at pickup.</p>
          <div className="grid4">
            {b.sealIds.map((sid) => {
              const st = s.seals.find((x) => x.id === sid)!.status;
              return (
                <div className="seal-tag" key={sid}>
                  <QR value={sid} size={120} />
                  <div className="mono" style={{ fontWeight: 800 }}>{sid}</div>
                  <div className="tiny">{st === "issued" ? "Not loaded yet" : st === "loaded" ? "On the lorry" : st === "intact" ? "Intact at port ✓" : "Broken ✕"}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {b.status !== "unpaid" && (
        <div className="card stack" style={{ textAlign: "center", justifyItems: "center" }}>
          <h2>Halal Passport</h2>
          <p className="small muted">Send this to your buyer. They scan it to see every halal check on this trip.</p>
          {link ? <QR value={link} size={220} /> : <div style={{ height: 220 }} />}
          <div className="row wrap noprint" style={{ justifyContent: "center" }}>
            <button className="btn sm" disabled={!link} onClick={() => navigator.clipboard?.writeText(link).then(() => toast("Passport link copied.", "ok"))}>Copy link</button>
            <a className="btn ghost sm" href={link || undefined} target="_blank" rel="noreferrer">Open as buyer</a>
            <a className="btn ghost sm" href={link ? `https://wa.me/?text=${encodeURIComponent("Halal Passport for " + b.code + ": " + link)}` : undefined} target="_blank" rel="noreferrer">WhatsApp</a>
          </div>
        </div>
      )}

      <div className="card stack">
        <h2>Halal trip record</h2>
        <Timeline events={b.chain} />
      </div>
    </div>
  );
}

function Account() {
  const { me } = useMe();
  const act = useAct();
  const [cert, setCert] = useState("");
  const [exp, setExp] = useState("");
  return (
    <div className="stack lg">
      <h1>Halal certificate</h1>
      <div className="card stack">
        <div className="row between"><span className="muted small">Company</span><b>{me.company}</b></div>
        <div className="row between"><span className="muted small">Product</span><b>{me.product}</b></div>
        <div className="row between"><span className="muted small">Halal park</span><b>{me.park}</b></div>
        <div className="row between"><span className="muted small">JAKIM certificate</span><b className="mono">{me.certNo || "None yet"}</b></div>
        {me.certExpiry > 0 && <div className="row between"><span className="muted small">Valid until</span><b>{op.fmtDateY(me.certExpiry)}</b></div>}
        <div className="row between">
          <span className="muted small">Status</span>
          <Pill kind={{ approved: "ok", pending: "warn", rejected: "bad", halal_ready: "orange" }[me.status]}>
            {{ approved: "Verified by HalalLoop", pending: "Being checked", rejected: "Not verified", halal_ready: "Halal-Ready programme" }[me.status]}
          </Pill>
        </div>
      </div>
      {me.status === "halal_ready" && (
        <div className="card stack">
          <h2>🎓 Halal-Ready package</h2>
          <p className="small">Training and paperwork support with our halal-institute partner so you can apply to JAKIM. Eligible Bumiputera SMEs may get MARA certification support.</p>
          <ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
            <li>Join the package ({rm(HALAL_READY_FEE)})</li>
            <li>Attend training and prepare your JAKIM application</li>
            <li>JAKIM certifies you → enter the certificate here → start shipping</li>
          </ol>
          {!me.halalReady?.paid ? (
            <button className="btn" onClick={() => act((s) => op.payHalalReady(s, me.id), "Welcome to Halal-Ready! Our partner will contact you.")}>Join Halal-Ready · {rm(HALAL_READY_FEE)}</button>
          ) : (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); act((s) => op.finishHalalReady(s, me.id, cert, exp ? new Date(exp + "T23:59:00").getTime() : 0), "Certificate sent for checking."); }}>
              <Pill kind="ok">✓ Enrolled · training in progress</Pill>
              <p className="small">Got your JAKIM certificate? Enter it here:</p>
              <input className="input mono" placeholder="Certificate number" value={cert} onChange={(e) => setCert(e.target.value)} required />
              <input className="input" type="date" value={exp} onChange={(e) => setExp(e.target.value)} required />
              <button className="btn">Submit certificate</button>
            </form>
          )}
          <p className="tiny muted">HalalLoop never issues halal certificates. Only JAKIM and state religious councils do.</p>
        </div>
      )}
    </div>
  );
}
