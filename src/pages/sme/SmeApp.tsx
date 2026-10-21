import { useState } from "react";
import { Link, Route, Routes, useParams } from "react-router-dom";
import { PageHead, Shell } from "../../components/Shell";
import { Empty, FillBar, Pill, QR, Stat, Timeline, useAct, useToast } from "../../components/ui";
import * as op from "../../data/ops";
import { BOOKING_STATUS, usePassportLink } from "../../data/passport";
import { useData, useUser } from "../../data/store";
import type { Booking, Sme } from "../../data/types";
import { HALAL_READY_FEE, LORRY_CAPACITY, OWN_LORRY_PER_PALLET, PRICE_PER_PALLET, quote, rm } from "../../lib/pricing";

function useMe() {
  const s = useData();
  const user = useUser()!;
  const me = s.smes.find((x) => x.id === user.smeId)!;
  const mine = s.bookings.filter((b) => b.smeId === me.id && b.status !== "cancelled").sort((a, b) => b.created - a.created);
  return { s, me, mine };
}

export default function SmeApp() {
  const { mine } = useMe();
  const unpaid = mine.filter((b) => b.status === "unpaid").length;
  return (
    <Shell
      view="sme"
      nav={[
        { to: "/sme", icon: "🏠", label: "Dashboard", end: true },
        { to: "/sme/book", icon: "📦", label: "Book a lorry", badge: unpaid },
        { to: "/sme/shipments", icon: "🚚", label: "My shipments" },
        { to: "/sme/documents", icon: "📄", label: "Documents & passport" },
        { to: "/sme/certificate", icon: "🛡️", label: "Halal certificate" },
      ]}
    >
      <Routes>
        <Route index element={<Dashboard />} />
        <Route path="book" element={<Book />} />
        <Route path="shipments" element={<Shipments />} />
        <Route path="shipments/:id" element={<Shipment />} />
        <Route path="documents" element={<Documents />} />
        <Route path="documents/:id" element={<Documents />} />
        <Route path="certificate" element={<Certificate />} />
      </Routes>
    </Shell>
  );
}

function CertBanner({ me }: { me: Sme }) {
  if (me.status === "approved") return null;
  if (me.status === "pending")
    return <div className="card warn small">⏳ <b>Certificate under review.</b> Our team is checking <span className="mono">{me.certNo}</span> with JAKIM. You can book once it's verified.</div>;
  if (me.status === "rejected")
    return <div className="card bad small">✕ <b>Certificate could not be verified.</b> Please check it under <Link to="/sme/certificate">Halal certificate</Link>.</div>;
  return <div className="card warn small">🎓 <b>You're in the Halal-Ready programme.</b> Finish it under <Link to="/sme/certificate">Halal certificate</Link> to start booking.</div>;
}

const STAGES = ["Booked", "Picked up", "On the road", "At port", "Delivered"];
function stageOf(s: ReturnType<typeof useData>, b: Booking) {
  if (b.status === "unpaid") return -1;
  const d = op.dep(s, b.depId);
  if (d.status === "delivered") return 4;
  if (d.status === "arrived") return 3;
  if (d.status === "in_transit") return 2;
  if (b.status === "loaded") return 1;
  return 0;
}
function Tracker({ at }: { at: number }) {
  return (
    <div className="track">
      {STAGES.map((t, i) => <div key={t} className={i <= at ? "on" : ""}><i />{t}</div>)}
    </div>
  );
}

// ---------- Dashboard ----------
function Dashboard() {
  const { s, me, mine } = useMe();
  const open = s.departures.filter((d) => d.status === "open").sort((a, b) => a.date - b.date)[0];
  const onOpen = open ? op.bookingsOf(s, open.id).find((b) => b.smeId === me.id) : undefined;
  const active = mine.find((b) => b.status !== "delivered");
  const paidOnes = mine.filter((b) => b.status !== "unpaid");
  const saved = paidOnes.reduce((n, b) => n + b.pallets * (OWN_LORRY_PER_PALLET - PRICE_PER_PALLET), 0);
  return (
    <div className="stack lg">
      <PageHead title={`Assalamualaikum, ${me.owner}`} note={`${me.company} · ${me.park}. Book space on a shared halal-certified lorry and track it to the port.`} />
      <CertBanner me={me} />
      <div className="grid4">
        <Stat v={rm(saved)} l="saved vs booking your own half-empty lorry" color="var(--green)" />
        <Stat v={paidOnes.reduce((n, b) => n + b.pallets, 0)} l="pallets shipped with HalalLoop" />
        <Stat v={mine.filter((b) => b.status === "delivered").length} l="trips delivered with halal proof" />
        <Stat v={me.status === "approved" ? "Verified" : "Pending"} l={`JAKIM certificate ${me.certNo || ""}`} color={me.status === "approved" ? "var(--green)" : "var(--amber)"} />
      </div>
      <div className="grid2" style={{ alignItems: "start" }}>
        {open && (
          <div className="card stack">
            <div className="row between">
              <div>
                <div className="tiny muted">Next shared lorry</div>
                <h2>{op.fmtDate(open.date)} · 7:30 AM</h2>
                <div className="small muted">{open.route}</div>
              </div>
              <Pill kind="ok">MS 2400 certified</Pill>
            </div>
            <FillBar others={op.palletsOn(s, open.id) - (onOpen?.pallets ?? 0)} mine={onOpen?.pallets ?? 0} />
            <div className="tiny muted">Bookings close {op.fmtTime(open.cutoff)}</div>
            <Link to="/sme/book" className="btn block">{onOpen ? (onOpen.status === "unpaid" ? "Finish payment" : "View my booking") : "Book pallet space"}</Link>
          </div>
        )}
        <div className="card stack">
          <h2>Current shipment</h2>
          {active && active.status !== "unpaid" ? (
            <>
              <div className="row between"><b className="mono">{active.code}</b><Pill kind={BOOKING_STATUS[active.status][1]}>{BOOKING_STATUS[active.status][0]}</Pill></div>
              <Tracker at={stageOf(s, active)} />
              <div className="row">
                <Link to={`/sme/shipments/${active.id}`} className="btn ghost sm">Track</Link>
                <Link to={`/sme/documents/${active.id}`} className="btn ghost sm">Halal Passport</Link>
              </div>
            </>
          ) : <p className="small muted">No shipment on the road right now.</p>}
        </div>
      </div>
    </div>
  );
}

// ---------- Book: quote → pay → done ----------
function Book() {
  const { s, me } = useMe();
  const act = useAct();
  const opens = s.departures.filter((d) => d.status === "open").sort((a, b) => a.date - b.date);
  const [depId, setDepId] = useState(opens[0]?.id ?? "");
  const [n, setN] = useState(4);
  const [method, setMethod] = useState("FPX online banking");
  const d = opens.find((x) => x.id === depId) ?? opens[0];
  if (!d) return <div className="stack lg"><PageHead title="Book a lorry" note="Choose a weekly halal-certified lorry and book pallet space." /><Empty>No lorries are open for booking right now.</Empty></div>;
  const mineHere = op.bookingsOf(s, d.id).find((b) => b.smeId === me.id);
  const step = !mineHere ? 1 : mineHere.status === "unpaid" ? 2 : 3;
  const used = op.palletsOn(s, d.id) - (mineHere?.pallets ?? 0);
  const space = LORRY_CAPACITY - used;
  const q = quote(mineHere?.pallets ?? n);

  return (
    <div className="stack lg">
      <PageHead title="Book a lorry" note="Pay only for the pallets you send. The lorry is halal-certified and shared with other halal SMEs." />
      <CertBanner me={me} />
      <div className="track" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
        {["1. Choose pallets", "2. Pay", "3. Booked"].map((t, i) => <div key={t} className={i + 1 <= step ? "on" : ""}><i />{t}</div>)}
      </div>

      <div className="grid2" style={{ alignItems: "start" }}>
        <div className="card stack">
          <label className="field">
            Lorry (route & departure)
            <select className="input" value={d.id} disabled={step > 1} onChange={(e) => setDepId(e.target.value)}>
              {opens.map((o) => <option key={o.id} value={o.id}>{o.route} · {op.fmtDate(o.date)}</option>)}
            </select>
          </label>
          <div className="tiny muted">Bookings close {op.fmtTime(d.cutoff)}. One pickup round, then straight to the port.</div>
          {step === 1 ? (
            <div>
              <div className="field" style={{ marginBottom: 6 }}>How many pallets?</div>
              <div className="row">
                <button className="btn ghost" aria-label="Fewer pallets" onClick={() => setN(Math.max(1, n - 1))}>−</button>
                <div style={{ fontSize: 36, fontWeight: 800, minWidth: 64, textAlign: "center" }}>{n}</div>
                <button className="btn ghost" aria-label="More pallets" onClick={() => setN(Math.min(6, space, n + 1))}>+</button>
                <span className="small muted">{space} spaces left</span>
              </div>
            </div>
          ) : <div className="row between"><span>Your pallets</span><b style={{ fontSize: 22 }}>{mineHere!.pallets}</b></div>}
          <FillBar others={used} mine={mineHere?.pallets ?? Math.min(n, space)} />
        </div>

        <div className="card stack">
          <h2>Price</h2>
          <div className="row between"><span>{q.pallets} pallets × {rm(PRICE_PER_PALLET)}</span><b>{rm(q.palletTotal)}</b></div>
          <div className="row between"><span>Weekly booking fee</span><b>{rm(q.bookingFee)}</b></div>
          <div className="row between"><span>Halal handling, seals & proof</span><Pill kind="ok">Included</Pill></div>
          <div className="row between" style={{ fontSize: 22, borderTop: "1px solid var(--line)", paddingTop: 10 }}><b>Total</b><b>{rm(q.total)}</b></div>
          <div className="card ok small">You save <b>{rm(q.saving)}</b> ({Math.round(q.savingPct * 100)}%) vs {rm(q.ownLorry)} on your own half-empty lorry.</div>
          <p className="tiny muted">One fixed price shown before you book. No hidden fees.</p>
        </div>
      </div>

      {step === 1 && (
        <button className="btn block" style={{ fontSize: 17 }} disabled={me.status !== "approved" || space < 1}
          onClick={() => act((st) => op.book(st, me.id, d.id, n), "Space reserved. Now pay to confirm.")}>
          Continue · reserve {n} pallets
        </button>
      )}

      {step === 2 && (
        <div className="card stack">
          <h2>2. Pay securely</h2>
          <div className="grid4">
            {["FPX online banking", "DuitNow QR", "Islamic pay-later partner"].map((m) => (
              <label key={m} className={`card row ${method === m ? "soft" : ""}`} style={{ cursor: "pointer", boxShadow: "none" }}>
                <input type="radio" name="pm" checked={method === m} onChange={() => setMethod(m)} /> {m}
              </label>
            ))}
          </div>
          <p className="small muted">A licensed payment partner holds your money and releases it to the lorry company only after the port signs for your goods.</p>
          <div className="row wrap">
            <button className="btn green" style={{ fontSize: 17 }} onClick={() => act((st) => op.pay(st, mineHere!.id), "Paid! Your halal seals and passport are ready.")}>Pay {rm(mineHere!.total)}</button>
            <button className="btn ghost" onClick={() => act((st) => op.cancel(st, mineHere!.id), "Reservation cancelled.")}>Cancel reservation</button>
          </div>
          <div className="demo-note">Demo mode: no real money moves.</div>
        </div>
      )}

      {step === 3 && (
        <div className="card ok stack">
          <h2>✓ You're booked on {op.fmtDate(d.date)}</h2>
          <p className="small">Next: stick one numbered halal seal on each pallet. The driver scans them at pickup, and every scan is added to your Halal Passport.</p>
          <div className="row wrap">
            <Link className="btn" to={`/sme/documents/${mineHere!.id}`}>Get seal tags & Halal Passport</Link>
            <Link className="btn ghost" to={`/sme/shipments/${mineHere!.id}`}>Track shipment</Link>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Shipments ----------
function Shipments() {
  const { s, mine } = useMe();
  return (
    <div className="stack lg">
      <PageHead title="My shipments" note="Every booking, where it is now, and its halal trip record." />
      {!mine.length && <Empty>No shipments yet. <Link to="/sme/book">Book your first pallets</Link>.</Empty>}
      {mine.map((b) => (
        <Link key={b.id} to={`/sme/shipments/${b.id}`} className="card stack" style={{ textDecoration: "none", color: "inherit" }}>
          <div className="row between wrap">
            <div><b className="mono">{b.code}</b><div className="small muted">{op.fmtDate(op.dep(s, b.depId).date)} · {b.pallets} pallets · {rm(b.total)}</div></div>
            <Pill kind={BOOKING_STATUS[b.status][1]}>{BOOKING_STATUS[b.status][0]}</Pill>
          </div>
          {b.status !== "unpaid" && <Tracker at={stageOf(s, b)} />}
        </Link>
      ))}
    </div>
  );
}

function Shipment() {
  const { id } = useParams();
  const { s, mine } = useMe();
  const b = mine.find((x) => x.id === id);
  if (!b) return <Empty>Shipment not found.</Empty>;
  const d = op.dep(s, b.depId);
  const h = op.haulierName(s, d);
  return (
    <div className="stack lg">
      <Link to="/sme/shipments" className="small">← All shipments</Link>
      <PageHead title={`Shipment ${b.code}`} note={`${d.route} · ${op.fmtDate(d.date)} · ${b.pallets} pallets`}
        action={<Link className="btn ghost" to={`/sme/documents/${b.id}`}>📄 Halal Passport</Link>} />
      {b.status === "unpaid" ? <div className="card warn">Waiting for payment. <Link to="/sme/book">Finish payment</Link></div> : <div className="card"><Tracker at={stageOf(s, b)} /></div>}
      <div className="grid4">
        <Stat v={h ? h.plate : "—"} l={h ? `${h.name} · MS 2400` : "lorry assigned after bookings close"} />
        <Stat v={`${b.sealIds.filter((x) => s.seals.find((z) => z.id === x)!.status !== "issued").length}/${b.pallets}`} l="seals scanned onto the lorry" />
        <Stat v={rm(b.total)} l="fixed price paid" />
      </div>
      <div className="card stack">
        <h2>Halal trip record</h2>
        <p className="small muted">Each step is fingerprinted and linked to the one before, so it can't be changed later.</p>
        <Timeline events={b.chain} />
      </div>
    </div>
  );
}

// ---------- Documents ----------
function Documents() {
  const { id } = useParams();
  const { s, me, mine } = useMe();
  const toast = useToast();
  const paid = mine.filter((b) => b.status !== "unpaid");
  const b = paid.find((x) => x.id === id) ?? paid[0];
  const link = usePassportLink(s, b);
  if (!b) return <div className="stack lg"><PageHead title="Documents & passport" note="Seal tags, receipts and the Halal Passport for each shipment." /><Empty>Documents appear here after you pay for a booking.</Empty></div>;
  const d = op.dep(s, b.depId);
  return (
    <div className="stack lg">
      <PageHead title="Documents & passport" note="Seal tags, receipts and the Halal Passport for each shipment."
        action={<select className="input noprint" style={{ width: "auto" }} value={b.id} onChange={(e) => (location.hash = `#/sme/documents/${e.target.value}`)}>
          {paid.map((x) => <option key={x.id} value={x.id}>{x.code} · {op.fmtDate(op.dep(s, x.depId).date)}</option>)}
        </select>} />
      <div className="grid2" style={{ alignItems: "start" }}>
        <div className="card stack" style={{ textAlign: "center", justifyItems: "center" }}>
          <h2>Halal Passport</h2>
          <p className="small muted">Send this to your buyer. They scan it and see every halal check on the trip. No app or account needed.</p>
          {link ? <QR value={link} size={230} /> : <div style={{ height: 230 }} />}
          <div className="mono small">{b.code}</div>
          <div className="row wrap noprint" style={{ justifyContent: "center" }}>
            <a className="btn" href={link || undefined} target="_blank" rel="noreferrer">Open as the buyer ↗</a>
            <button className="btn ghost" disabled={!link} onClick={() => navigator.clipboard?.writeText(link).then(() => toast("Passport link copied.", "ok"))}>Copy link</button>
            <a className="btn ghost" href={link ? `https://wa.me/?text=${encodeURIComponent("Halal Passport for " + b.code + ": " + link)}` : undefined} target="_blank" rel="noreferrer">WhatsApp</a>
          </div>
        </div>
        <div className="card stack">
          <div className="row between"><h2>Receipt</h2><button className="btn ghost sm noprint" onClick={() => window.print()}>🖨 Print</button></div>
          <div className="small muted">{me.company} · {b.code} · {op.fmtDateY(b.created)}</div>
          <div className="row between small"><span>{b.pallets} pallets × {rm(PRICE_PER_PALLET)} · {d.route}</span><b>{rm(b.pallets * PRICE_PER_PALLET)}</b></div>
          <div className="row between small"><span>Weekly booking fee</span><b>{rm(b.total - b.pallets * PRICE_PER_PALLET)}</b></div>
          <div className="row between small"><span>Halal handling, seals & proof</span><b>RM0</b></div>
          <div className="row between" style={{ borderTop: "1px solid var(--line)", paddingTop: 8 }}><b>Total paid</b><b>{rm(b.total)}</b></div>
          <div className="tiny muted">Held by the payment partner until delivery. 85% goes to the certified lorry company.</div>
        </div>
      </div>
      <div className="card stack">
        <div className="row between"><h2>Halal seal tags</h2><button className="btn ghost sm noprint" onClick={() => window.print()}>🖨 Print tags</button></div>
        <p className="small muted">Wrap each pallet and stick one numbered seal on it. The driver scans these at pickup; unknown pallets are refused.</p>
        <div className="grid4">
          {b.sealIds.map((sid) => {
            const st = s.seals.find((x) => x.id === sid)!.status;
            return (
              <div className="seal-tag" key={sid}>
                <QR value={sid} size={120} />
                <div className="mono" style={{ fontWeight: 800 }}>{sid}</div>
                <div className="tiny">{{ issued: "Not loaded yet", loaded: "On the lorry", intact: "Intact at port ✓", broken: "Broken ✕" }[st]}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ---------- Certificate ----------
function Certificate() {
  const { me } = useMe();
  const act = useAct();
  const [cert, setCert] = useState("");
  const [exp, setExp] = useState("");
  return (
    <div className="stack lg">
      <PageHead title="Halal certificate" note="Only JAKIM-certified goods can ride a HalalLoop lorry. We check every certificate before your first booking." />
      <div className="card stack" style={{ maxWidth: 620 }}>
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
        <div className="card stack" style={{ maxWidth: 620 }}>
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
        </div>
      )}
      <p className="tiny muted">HalalLoop never issues halal certificates. Only JAKIM and state religious councils do.</p>
    </div>
  );
}
