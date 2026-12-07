import { useEffect, useState } from "react";
import { Link, Route, Routes, useParams } from "react-router-dom";
import { PageHead, Shell } from "../../components/Shell";
import { ArrowRight, CalendarClock, FileText, Home, PackagePlus, PiggyBank, ShieldCheck, Truck } from "lucide-react";
import { Empty, FillBar, Pill, QR, Stat, Stepper, Timeline, useAct, useToast } from "../../components/ui";
import { LoadView, RouteView } from "../../components/three/Stage3D";
import { routeFor, slotsFor } from "../../data/views";
import * as op from "../../data/ops";
import { BOOKING_STATUS, usePassportLink } from "../../data/passport";
import { useData, useUser } from "../../data/store";
import type { Booking, Sme } from "../../data/types";
import { LORRY_CAPACITY, OWN_LORRY_PER_PALLET, PRICE_PER_PALLET, quote, rm } from "../../lib/pricing";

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
      sect="Aida Premium Sambal"
      nav={[
        { to: "/sme", icon: Home, label: "Home", end: true },
        { to: "/sme/book", icon: PackagePlus, label: "Book pallets", short: "Book", badge: unpaid },
        { to: "/sme/shipments", icon: Truck, label: "My shipments", short: "Shipments" },
        { to: "/sme/documents", icon: FileText, label: "Trip records & seals", short: "Records" },
        { to: "/sme/certificate", icon: ShieldCheck, label: "Halal certificate", short: "Certificate" },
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
    return <div className="card warn small"><b>Certificate under review.</b> Our team is checking <span className="mono">{me.certNo}</span> with JAKIM. You can book once it's verified.</div>;
  if (me.status === "rejected")
    return <div className="card bad small"><b>Certificate could not be verified.</b> Please check it under <Link to="/sme/certificate">Halal certificate</Link>.</div>;
  return <div className="card warn small"><b>No valid JAKIM certificate on file.</b> Only certified goods can ride a HalalLoop lorry.</div>;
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
  const active = mine.find((b) => b.status !== "delivered" && b.status !== "unpaid");
  const paidOnes = mine.filter((b) => b.status !== "unpaid");
  const saved = paidOnes.reduce((n, b) => n + b.pallets * OWN_LORRY_PER_PALLET - b.total, 0);
  const cta = !open ? null : !onOpen ? ["Book pallets on this lorry", "/sme/book"] : onOpen.status === "unpaid" ? ["Finish payment", "/sme/book"] : ["Print my seal tags", `/sme/documents/${onOpen.id}`];
  return (
    <div className="stack lg">
      <PageHead title={`Assalamualaikum, ${me.owner}`} note={`${me.company} · ${me.park}`} />
      <CertBanner me={me} />
      {open && (
        <div className="card pad0">
          <div className="grid2" style={{ gap: 0 }}>
            <div className="stack" style={{ padding: 22, alignContent: "start" }}>
              <span className="eyebrow">Next shared lorry</span>
              <h2 style={{ fontSize: 22 }}>{op.fmtDate(open.date)} · 7:30 AM</h2>
              <div className="muted small">{open.route}</div>
              <div className="row wrap"><Pill kind="ok">MS 2400-1 halal-certified</Pill><Pill kind="info"><CalendarClock size={12} /> Closes {op.fmtTime(open.cutoff)}</Pill></div>
              <FillBar others={op.palletsOn(s, open.id) - (onOpen?.pallets ?? 0)} mine={onOpen?.pallets ?? 0} />
              {onOpen && onOpen.status !== "unpaid" && <div className="card ok small">You're on this lorry with <b>{onOpen.pallets} pallets</b>. Stick one seal tag on each pallet before Thursday.</div>}
              {cta && <Link to={cta[1]} className="btn lg block">{cta[0]} <ArrowRight size={18} /></Link>}
              <p className="tiny muted">RM{PRICE_PER_PALLET} per pallet + RM10 weekly booking fee. Nothing else.</p>
            </div>
            <LoadView slots={slotsFor(s, open.id, me.id)} height={340} hud={<div className="hud"><span className="pill plain">{op.palletsOn(s, open.id)} of {LORRY_CAPACITY} spaces booked</span></div>} />
          </div>
        </div>
      )}
      <div className="grid4">
        <Stat icon={PiggyBank} v={rm(saved)} l="saved vs a half-empty lorry of your own (fees included)" color="var(--green)" />
        <Stat icon={PackagePlus} v={paidOnes.reduce((n, b) => n + b.pallets, 0)} l="pallets shipped with HalalLoop" />
        {(() => { const n = mine.filter((b) => b.status === "delivered").length; return <Stat icon={Truck} v={n} l={`${n === 1 ? "trip" : "trips"} delivered with proof`} />; })()}
        <Stat icon={ShieldCheck} v={me.status === "approved" ? "Verified" : "Pending"} l={`JAKIM certificate ${me.certNo || ""}`} color={me.status === "approved" ? "var(--green)" : "var(--amber)"} />
      </div>
      <div className="card stack">
        <div className="card-h"><h2>Current shipment</h2>{active && <Link to={`/sme/shipments/${active.id}`} className="btn ghost sm">Track live <ArrowRight size={14} /></Link>}</div>
        {active ? (
          <>
            <div className="row between"><b className="mono">{active.code}</b><Pill kind={BOOKING_STATUS[active.status][1]}>{BOOKING_STATUS[active.status][0]}</Pill></div>
            <Tracker at={stageOf(s, active)} />
          </>
        ) : <p className="small muted">Nothing on the road right now. Your last delivered trip is under <Link className="inl" to="/sme/documents">Trip records</Link>.</p>}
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
  if (!d) return <div className="stack lg"><PageHead title="Book pallets" note="Choose a weekly halal-certified lorry and book pallet space." /><Empty icon={Truck}>No lorries are open for booking right now. A new weekly lorry opens every Wednesday.</Empty></div>;
  const mineHere = op.bookingsOf(s, d.id).find((b) => b.smeId === me.id);
  const step = !mineHere ? 1 : mineHere.status === "unpaid" ? 2 : 3;
  const used = op.palletsOn(s, d.id) - (mineHere?.pallets ?? 0);
  const space = LORRY_CAPACITY - used;
  const q = quote(mineHere?.pallets ?? n);

  return (
    <div className="stack lg">
      <PageHead title="Book pallets" note="Pay only for the pallets you send. The lorry is halal-certified and shared only with other certified halal SMEs." />
      <CertBanner me={me} />
      <div className="card"><Stepper steps={["Choose pallets", "Pay", "Booked"]} at={step === 3 ? 3 : step - 1} /></div>

      <div className="grid2" style={{ alignItems: "start" }}>
        <div className="card stack">
          <label className="field">
            Lorry (route & departure)
            <select className="input" aria-label="Lorry and departure" value={d.id} disabled={step > 1} onChange={(e) => setDepId(e.target.value)}>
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
                <span className="small muted">{Math.max(0, space - n)} of {space} spaces left after yours · up to 6 per exporter</span>
              </div>
            </div>
          ) : <div className="row between"><span>Your pallets</span><b style={{ fontSize: 22 }}>{mineHere!.pallets}</b></div>}
          <FillBar others={used} mine={mineHere?.pallets ?? Math.min(n, space)} />
          <LoadView slots={slotsFor(s, d.id, me.id, mineHere ? 0 : Math.min(n, space))} height={260}
            hud={<div className="hud"><span className="pill orange plain">Orange = your {mineHere?.pallets ?? Math.min(n, space)} {(mineHere?.pallets ?? Math.min(n, space)) === 1 ? "pallet" : "pallets"}</span></div>} />
        </div>

        <div className="card stack">
          <h2>Price</h2>
          <div className="row between"><span>{q.pallets} pallets × {rm(PRICE_PER_PALLET)}</span><b>{rm(q.palletTotal)}</b></div>
          <div className="row between"><span>Weekly booking fee</span><b>{rm(q.bookingFee)}</b></div>
          <div className="row between"><span>Halal handling, seals & proof</span><Pill kind="ok">Included</Pill></div>
          <div className="row between" style={{ fontSize: 22, borderTop: "1px solid var(--line)", paddingTop: 10 }}><b>Total</b><b>{rm(q.total)}</b></div>
          <div className="card ok small">You save <b>{rm(q.ownLorry - q.total)}</b> ({Math.round(((q.ownLorry - q.total) / q.ownLorry) * 100)}%) including the fee, vs about {rm(q.ownLorry)} for {q.pallets} pallets on your own half-empty lorry.</div>
          <p className="tiny muted">This lorry runs once {10} or more pallets are booked. If it doesn't fill, your pallets move to next Thursday at no charge, or you can cancel for a full refund.</p>
          <p className="tiny muted">One fixed price shown before you book. No hidden fees.</p>
        </div>
      </div>

      {step === 1 && (
        <button className="btn block" style={{ fontSize: 17 }} disabled={me.status !== "approved" || space < 1}
          onClick={() => act((st) => op.book(st, me.id, d.id, n), "Space reserved. Pay below to confirm it.")}>
          Reserve {n} pallets · {rm(quote(n).total)} <ArrowRight size={18} />
        </button>
      )}

      {step === 2 && <ScrollToMe />}
      {step === 2 && (
        <div className="card stack">
          <h2 id="pay">Pay securely</h2>
          <div className="grid4">
            {["FPX online banking", "DuitNow QR", "Islamic pay-later partner"].map((m) => (
              <label key={m} className={`card row ${method === m ? "soft" : ""}`} style={{ cursor: "pointer", boxShadow: "none" }}>
                <input type="radio" name="pm" checked={method === m} onChange={() => setMethod(m)} /> {m}
              </label>
            ))}
          </div>
          <p className="small muted">A licensed payment partner holds your money and releases it to the lorry company only after the port signs for your goods.</p>
          <div className="row wrap">
            <button className="btn green" style={{ fontSize: 17 }} onClick={() => act((st) => op.pay(st, mineHere!.id), "Paid. Your seal tags are ready to print.", ["Print seal tags", `/sme/documents/${mineHere!.id}`])}>Pay {rm(mineHere!.total)}</button>
            <button className="btn ghost" onClick={() => act((st) => op.cancel(st, mineHere!.id), "Reservation cancelled.")}>Cancel reservation</button>
          </div>
          <div className="demo-note">Sample week: no real money moves.</div>
        </div>
      )}

      {step === 3 && (
        <div className="card ok stack">
          <h2>You're booked on {op.fmtDate(d.date)}</h2>
          <p className="small">Next: stick one numbered, tamper-evident seal on each pallet. The driver scans them at pickup, and every scan is added to your trip record.</p>
          <div className="row wrap">
            <Link className="btn" to={`/sme/documents/${mineHere!.id}`}>Print seal tags <ArrowRight size={16} /></Link>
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
      {!mine.length && <Empty icon={Truck}>No shipments yet. <Link to="/sme/book">Book your first pallets</Link>.</Empty>}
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
      <Link to="/sme/shipments" className="crumb">← All shipments</Link>
      <PageHead title={`Shipment ${b.code}`} note={`${d.route} · ${op.fmtDate(d.date)} · ${b.pallets} pallets`}
        action={<Link className="btn ghost" to={`/sme/documents/${b.id}`}><FileText size={16} /> Trip record &amp; QR</Link>} />
      {b.status === "unpaid" ? <div className="card warn">Waiting for payment. <Link to="/sme/book">Finish payment</Link></div> : <div className="card"><Tracker at={stageOf(s, b)} /></div>}
      {b.status !== "unpaid" && (
        <RouteView {...routeFor(s, d)} height={400} hud={
          <div className="hud">
            <Pill kind={d.status === "delivered" ? "ok" : d.status === "in_transit" ? "orange" : "info"}>{["delivered", "arrived"].includes(d.status) ? "At Penang Port" : d.status === "in_transit" ? "On the highway" : d.status === "loading" ? "Picking up" : "Waiting for pickup day"}</Pill>
            {h && <span className="pill plain">{h.plate}</span>}
          </div>} />
      )}
      <div className="grid4">
        <Stat v={h ? h.plate : "—"} l={h ? `${h.name} · MS 2400-1` : "lorry assigned after bookings close"} />
        <Stat v={`${b.sealIds.filter((x) => s.seals.find((z) => z.id === x)!.status !== "issued").length}/${b.pallets}`} l="seals scanned onto the lorry" />
        <Stat v={rm(b.total)} l="fixed price paid" />
      </div>
      <div className="card stack">
        <h2>Trip record</h2>
        <p className="small muted">Every check on your pallets, in order. Each step is linked to the one before, so a later edit would show.</p>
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
  if (!b) return <div className="stack lg"><PageHead title="Trip records & seals" note="Seal tags, receipts and the buyer QR for each shipment." /><Empty icon={FileText}>These appear after you pay for a booking. <Link to="/sme/book">Book pallets</Link></Empty></div>;
  const d = op.dep(s, b.depId);
  return (
    <div className="stack lg">
      <PageHead title="Trip records & seals" note="Seal tags to print, your receipt, and the QR your buyer scans to check the trip."
        action={<select className="input noprint" aria-label="Choose shipment" style={{ width: "auto" }} value={b.id} onChange={(e) => (location.hash = `#/sme/documents/${e.target.value}`)}>
          {paid.map((x) => <option key={x.id} value={x.id}>{x.code} · {op.fmtDate(op.dep(s, x.depId).date)}</option>)}
        </select>} />
      <div className="grid2" style={{ alignItems: "start" }}>
        <div className="card stack" style={{ textAlign: "center", justifyItems: "center" }}>
          <h2>Buyer QR: trip record</h2>
          <p className="small muted">Send this to your buyer. They scan it and see every halal check on the trip. No app or account needed.</p>
          {link ? <QR value={link} size={230} /> : <div style={{ height: 230 }} />}
          <div className="mono small">{b.code}</div>
          <div className="row wrap noprint" style={{ justifyContent: "center" }}>
            <a className="btn" href={link || undefined} target="_blank" rel="noreferrer">Open as the buyer ↗</a>
            <button className="btn ghost" disabled={!link} onClick={() => { const fallback = () => window.prompt("Copy this link for your buyer:", link); try { navigator.clipboard ? navigator.clipboard.writeText(link).then(() => toast("Link copied. Paste it to your buyer.", "ok"), fallback) : fallback(); } catch { fallback(); } }}>Copy link</button>
            <a className="btn ghost" href={link ? `https://wa.me/?text=${encodeURIComponent("HalalLoop trip record for " + b.code + ": " + link)}` : undefined} target="_blank" rel="noreferrer">WhatsApp</a>
          </div>
        </div>
        <div className="card stack">
          <div className="row between"><h2>Receipt</h2><button className="btn ghost sm noprint" onClick={() => window.print()}>Print</button></div>
          <div className="small muted">{me.company} · {b.code} · {op.fmtDateY(b.created)}</div>
          <div className="row between small"><span>{b.pallets} pallets × {rm(PRICE_PER_PALLET)} · {d.route}</span><b>{rm(b.pallets * PRICE_PER_PALLET)}</b></div>
          <div className="row between small"><span>Weekly booking fee</span><b>{rm(b.total - b.pallets * PRICE_PER_PALLET)}</b></div>
          <div className="row between small"><span>Halal handling, seals & proof</span><b>RM0</b></div>
          <div className="row between" style={{ borderTop: "1px solid var(--line)", paddingTop: 8 }}><b>Total paid</b><b>{rm(b.total)}</b></div>
          <div className="tiny muted">Held by the payment partner until delivery. 85% goes to the certified lorry company.</div>
        </div>
      </div>
      <div className="card stack tags-print">
        <div className="row between"><h2>Numbered seal tags</h2><button className="btn ghost sm noprint" onClick={() => { document.body.classList.add("print-tags"); window.print(); document.body.classList.remove("print-tags"); }}>Print tags</button></div>
        <p className="small muted">Wrap each pallet and stick one numbered seal on it. The driver scans these at pickup; unknown pallets are refused.</p>
        <div className="grid4">
          {b.sealIds.map((sid) => {
            const st = s.seals.find((x) => x.id === sid)!.status;
            return (
              <div className="seal-tag" key={sid}>
                <QR value={sid} size={120} />
                <div className="mono" style={{ fontWeight: 800 }}>{sid}</div>
                <div className="tiny">{me.company} · {b.code}</div>
                <div className="tiny noprint">{{ issued: "Not loaded yet", loaded: "On the lorry", intact: "Intact at port ✓", broken: "Broken ✕" }[st]}</div>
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
          <Pill kind={{ approved: "ok", pending: "warn", rejected: "bad", halal_ready: "warn" }[me.status]}>
            {{ approved: "Checked on MYeHALAL", pending: "Being checked", rejected: "Not verified", halal_ready: "No certificate" }[me.status]}
          </Pill>
        </div>
      </div>
      <div className="card soft small" style={{ maxWidth: 620 }}>
        <b>What we check, and when.</b> Before each booking we confirm the certificate is valid past the trip date. At pickup the driver only loads pallets with seals issued to you, and our field team checks the goods match the products on your certificate.
      </div>
      <p className="tiny muted">HalalLoop never issues halal certificates. Only JAKIM and state religious councils do.</p>
    </div>
  );
}

/** Brings the payment card into view right after a reservation. */
function ScrollToMe() {
  useEffect(() => { setTimeout(() => document.getElementById("pay")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50); }, []);
  return null;
}
