import { append, type EventType } from "../lib/ledger";
import { BOOKING_FEE, HAULIER_FLOOR, HAULIER_SHARE, LORRY_CAPACITY, PRICE_PER_PALLET, rm } from "../lib/pricing";
import { sha256 } from "../lib/sha256";
import type { Booking, Departure, Seal, Sme, State } from "./types";

// Every change to the system goes through these functions. They mutate a draft
// copy of the state; the store saves the draft and tells the screens to redraw.
// To move to a cloud database, these become API calls with the same names.

export class OpError extends Error {}
const fail = (msg: string): never => {
  throw new OpError(msg);
};

const nextId = (s: State, prefix: string) => `${prefix}${String(++s.seq).padStart(4, "0")}`;
export const fmtDate = (ms: number) =>
  new Date(ms).toLocaleDateString("en-MY", { weekday: "short", day: "numeric", month: "short" });
export const fmtDateY = (ms: number) =>
  new Date(ms).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" });
export const fmtTime = (ms: number) =>
  new Date(ms).toLocaleString("en-MY", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const dep = (s: State, id: string) => s.departures.find((d) => d.id === id) ?? fail("Departure not found");
export const sme = (s: State, id: string) => s.smes.find((x) => x.id === id) ?? fail("SME not found");
export const bookingsOf = (s: State, depId: string) => s.bookings.filter((b) => b.depId === depId && b.status !== "cancelled");
export const palletsOn = (s: State, depId: string) => bookingsOf(s, depId).reduce((n, b) => n + b.pallets, 0);
export const sealsOf = (s: State, depId: string) => {
  const ids = new Set(bookingsOf(s, depId).map((b) => b.id));
  return s.seals.filter((x) => ids.has(x.bookingId));
};
export const haulierName = (s: State, d: Departure) => s.hauliers.find((h) => h.id === d.haulierId);

function record(b: Booking, t: EventType, by: string, detail: string, now: number) {
  b.chain = append(b.chain, t, by, detail, now);
}
function recordRun(s: State, d: Departure, t: EventType, by: string, detail: string, now: number) {
  for (const b of bookingsOf(s, d.id)) if (b.status !== "unpaid") record(b, t, by, detail, now);
}
function alert(s: State, depId: string, level: "warn" | "bad" | "info", text: string, now: number) {
  s.alerts.unshift({ id: nextId(s, "AL"), ts: now, depId, level, text, open: level !== "info" });
}

// ---------- accounts ----------
export function signUpSme(
  s: State,
  f: { company: string; owner: string; email: string; password: string; park: string; product: string; phone: string; certNo: string; certExpiry: number },
  now = Date.now(),
) {
  const email = f.email.trim().toLowerCase();
  if (!f.company.trim() || !f.owner.trim()) fail("Please fill in your company and name.");
  if (!/^\S+@\S+\.\S+$/.test(email)) fail("Please enter a valid email.");
  if (f.password.length < 6) fail("Password needs at least 6 characters.");
  if (s.users.some((u) => u.email === email)) fail("This email already has an account.");
  const certified = f.certNo.trim().length > 0;
  if (certified && f.certExpiry < now) fail("This halal certificate has expired. Renew it with JAKIM first.");
  const id = nextId(s, "SME");
  const row: Sme = {
    id, company: f.company.trim(), owner: f.owner.trim(), park: f.park, product: f.product.trim() || "Halal food products",
    phone: f.phone.trim(), certNo: f.certNo.trim().toUpperCase(), certExpiry: certified ? f.certExpiry : 0,
    status: certified ? "pending" : "halal_ready", joined: now,
    halalReady: certified ? undefined : { paid: false, stage: "enrolled" },
  };
  s.smes.push(row);
  s.users.push({ id: nextId(s, "U"), email, name: f.owner.trim(), role: "sme", pass: sha256(f.password), smeId: id });
  return row;
}

export function setSmeStatus(s: State, smeId: string, status: "approved" | "rejected") {
  const x = sme(s, smeId);
  if (!x.certNo) fail("This SME has no halal certificate yet. They can book once JAKIM certifies them.");
  x.status = status;
}

export function payHalalReady(s: State, smeId: string) {
  const x = sme(s, smeId);
  x.halalReady = { paid: true, stage: "training" };
}

export function finishHalalReady(s: State, smeId: string, certNo: string, certExpiry: number) {
  const x = sme(s, smeId);
  if (!certNo.trim()) fail("Enter the new JAKIM certificate number.");
  x.certNo = certNo.trim().toUpperCase();
  x.certExpiry = certExpiry;
  x.status = "pending";
  x.halalReady = { paid: true, stage: "applied" };
}

// ---------- SME booking ----------
export function book(s: State, smeId: string, depId: string, pallets: number, now = Date.now()) {
  const x = sme(s, smeId);
  const d = dep(s, depId);
  if (x.status !== "approved") fail("Your halal certificate must be verified before you can book.");
  if (x.certExpiry < d.date) fail("Your halal certificate expires before this trip. Please renew it first.");
  if (d.status !== "open") fail("Bookings for this lorry are closed.");
  if (now > d.cutoff) fail("The booking cut-off for this lorry has passed.");
  if (!Number.isInteger(pallets) || pallets < 1 || pallets > 6) fail("You can book 1 to 6 pallets.");
  if (bookingsOf(s, depId).some((b) => b.smeId === smeId)) fail("You already have a booking on this lorry.");
  const space = LORRY_CAPACITY - palletsOn(s, depId);
  if (pallets > space) fail(`Only ${space} pallet space(s) left on this lorry.`);
  const b: Booking = {
    id: nextId(s, "B"), code: "", depId, smeId, pallets, total: pallets * PRICE_PER_PALLET + BOOKING_FEE,
    status: "unpaid", created: now, sealIds: [], chain: [],
  };
  b.code = "HP-" + b.id.slice(1);
  record(b, "cert_checked", "HalalLoop", `${x.certNo} valid to ${fmtDateY(x.certExpiry)} (JAKIM)`, now);
  record(b, "booked", x.company, `${pallets} pallets · ${d.route} · ${fmtDate(d.date)}`, now);
  s.bookings.push(b);
  return b;
}

export function pay(s: State, bookingId: string, now = Date.now()) {
  const b = s.bookings.find((x) => x.id === bookingId) ?? fail("Booking not found");
  if (b.status !== "unpaid") fail("This booking is already paid.");
  b.status = "paid";
  record(b, "paid", "Payment partner", "Payment held until delivery", now);
  for (let i = 0; i < b.pallets; i++) {
    const seal: Seal = { id: "HL-" + String(4000 + ++s.seq), bookingId: b.id, status: "issued" };
    s.seals.push(seal);
    b.sealIds.push(seal.id);
  }
  record(b, "seals_issued", "HalalLoop", b.sealIds.join(", "), now);
}

export function cancel(s: State, bookingId: string) {
  const b = s.bookings.find((x) => x.id === bookingId) ?? fail("Booking not found");
  if (b.status !== "unpaid") fail("Paid bookings are cancelled by the HalalLoop team.");
  b.status = "cancelled";
}

// ---------- operations (admin) ----------
export function openDeparture(s: State, route: string, now = Date.now()) {
  const latest = Math.max(now, ...s.departures.filter((d) => d.route === route).map((d) => d.date));
  const date = latest + 7 * 86_400_000;
  const id = nextId(s, "D-");
  const d: Departure = {
    id, code: "LORRY-" + id.slice(2), route, date, cutoff: date - 37.5 * 3_600_000,
    status: "open", stops: [], stopIndex: 0, rejected: [],
  };
  s.departures.push(d);
  return d;
}

export function closeBookings(s: State, depId: string, now = Date.now()) {
  const d = dep(s, depId);
  if (d.status !== "open") fail("Bookings are already closed.");
  const unpaid = bookingsOf(s, depId).filter((b) => b.status === "unpaid");
  unpaid.forEach((b) => (b.status = "cancelled"));
  const paid = bookingsOf(s, depId);
  if (!paid.length) fail("No paid bookings on this lorry yet.");
  // Plan one pickup round: north to south, in booking order within a park.
  d.stops = [...new Set(paid.sort((a, b) => a.created - b.created).map((b) => b.smeId))];
  d.status = "closed";
  alert(s, depId, "info", `Bookings closed: ${paid.length} SMEs, ${palletsOn(s, depId)}/${LORRY_CAPACITY} pallets. Route planned.`, now);
}

export function assignLorry(s: State, depId: string, haulierId: string, now = Date.now()) {
  const d = dep(s, depId);
  const h = s.hauliers.find((x) => x.id === haulierId) ?? fail("Lorry company not found");
  if (d.status !== "closed" && d.status !== "assigned") fail("Close bookings before assigning a lorry.");
  if (h.expiry < d.date) fail(`${h.name}'s MS 2400-1 certificate expires before this trip.`);
  d.haulierId = haulierId;
  d.status = "assigned";
  recordRun(s, d, "lorry_assigned", "HalalLoop", `${h.plate} · ${h.name} · MS 2400-1 ${h.ms2400}`, now);
}

export function releasePayout(s: State, depId: string, now = Date.now()) {
  const p = s.payouts.find((x) => x.depId === depId) ?? fail("No payout for this trip yet.");
  if (p.status === "released") fail("Already paid.");
  p.status = "released";
  p.releasedAt = now;
  const d = dep(s, depId);
  recordRun(s, d, "payout", "Payment partner", "Lorry company paid (85% of pallet charges, floor applied if needed)", now);
  s.alerts.forEach((a) => a.depId === depId && a.level === "info" && (a.open = false));
}

export function resolveAlert(s: State, id: string) {
  const a = s.alerts.find((x) => x.id === id);
  if (a) a.open = false;
}

// ---------- driver ----------
export function cleanCheck(s: State, depId: string, photo: string, by: string, now = Date.now()) {
  const d = dep(s, depId);
  if (d.status !== "assigned") fail("This run is not ready for pickup.");
  if (!photo) fail("Take a photo of the empty, clean lorry first.");
  d.cleanPhoto = photo;
  d.status = "loading";
  d.stopIndex = 0;
  recordRun(s, d, "clean_check", by, "Lorry photographed clean · no non-halal goods on board", now);
}

export function scanAtPickup(s: State, depId: string, code: string, by: string, now = Date.now()) {
  const d = dep(s, depId);
  if (d.status !== "loading") fail("Start the run with the clean-lorry check first.");
  const id = code.trim().toUpperCase();
  const seal = sealsOf(s, depId).find((x) => x.id === id);
  if (!seal) {
    d.rejected.push(id);
    recordRun(s, d, "seal_rejected", by, `${id || "(no code)"} is not on today's list · pallet refused`, now);
    alert(s, depId, "bad", `Unknown pallet ${id || "(no code)"} refused at pickup.`, now);
    return { ok: false, msg: `${id || "This pallet"} is not on today's booking list. Do NOT load it. The team has been alerted.` };
  }
  if (seal.status !== "issued") return { ok: true, msg: `${id} was already scanned.` };
  // The lorry works the stops in order: a seal can only be loaded at the factory the lorry is at.
  const owner = s.bookings.find((x) => x.id === seal.bookingId)!.smeId;
  const firstOpen = d.stops.find((sid) => sealsOf(s, depId).some((z) => z.status === "issued" && s.bookings.find((x) => x.id === z.bookingId)?.smeId === sid));
  if (firstOpen && owner !== firstOpen) return { ok: false, msg: `${id} belongs to ${sme(s, owner).company}, a later stop. Finish loading at ${sme(s, firstOpen).company} first.` };
  seal.status = "loaded";
  const b = s.bookings.find((x) => x.id === seal.bookingId)!;
  record(b, "seal_pickup", by, `${id} loaded, seal intact`, now);
  if (b.sealIds.every((sid) => s.seals.find((x) => x.id === sid)!.status !== "issued")) b.status = "loaded";
  const stop = d.stops.indexOf(b.smeId);
  if (stop >= 0 && stop >= d.stopIndex) d.stopIndex = stop;
  return { ok: true, msg: `${id} accepted · ${sme(s, b.smeId).company}` };
}

export function lockAndGo(s: State, depId: string, by: string, now = Date.now()) {
  const d = dep(s, depId);
  if (d.status !== "loading") fail("Nothing to lock yet.");
  const left = sealsOf(s, depId).filter((x) => x.status === "issued");
  if (left.length) fail(`${left.length} pallet(s) not scanned yet: ${left.map((x) => x.id).join(", ")}`);
  d.status = "in_transit";
  recordRun(s, d, "door_locked", by, "Door sensor locked · GPS on", now);
  recordRun(s, d, "departed", by, `${palletsOn(s, depId)} pallets on board, heading to the port`, now + 1000);
}

export function arrive(s: State, depId: string, by: string, now = Date.now()) {
  const d = dep(s, depId);
  if (d.status !== "in_transit") fail("The lorry has not left yet.");
  d.status = "arrived";
  recordRun(s, d, "arrived", by, "Arrived at the port consolidator · door never opened en route", now);
}

// ---------- port ----------
export function portCheck(s: State, depId: string, code: string, intact: boolean, by: string, now = Date.now()) {
  const d = dep(s, depId);
  if (d.status !== "arrived") fail("This lorry has not arrived yet.");
  const id = code.trim().toUpperCase();
  const seal = sealsOf(s, depId).find((x) => x.id === id);
  if (!seal) return { ok: false, msg: `${id || "This code"} is not part of this load.` };
  if (seal.status === "intact" || seal.status === "broken") return { ok: true, msg: `${id} already checked.` };
  seal.status = intact ? "intact" : "broken";
  const b = s.bookings.find((x) => x.id === seal.bookingId)!;
  record(b, intact ? "seal_intact" : "seal_broken", by, intact ? `${id} matches, unbroken` : `${id} BROKEN · pallet held, SME and buyer told`, now);
  if (!intact) alert(s, depId, "bad", `Seal ${id} found broken at the port. Pallet held.`, now);
  return { ok: intact, msg: intact ? `${id} intact ✓` : `${id} marked broken. The pallet is held.` };
}

export function signDelivery(s: State, depId: string, name: string, signature: string, now = Date.now()) {
  const d = dep(s, depId);
  if (d.status !== "arrived") fail("This lorry has not arrived yet.");
  const left = sealsOf(s, depId).filter((x) => x.status === "loaded");
  if (left.length) fail(`Check every seal first. ${left.length} left: ${left.map((x) => x.id).join(", ")}`);
  if (!name.trim()) fail("Type your name.");
  if (!signature) fail("Please sign in the box.");
  d.pod = { name: name.trim(), signature, at: now };
  d.status = "delivered";
  const bs = bookingsOf(s, depId);
  bs.forEach((b) => (b.status = "delivered"));
  const all = sealsOf(s, depId);
  const held = all.filter((z) => z.status === "broken").length;
  const good = all.length - held;
  recordRun(s, d, "delivered", name.trim(), held ? `${good} pallets received · ${held} held (broken seal) · proof of delivery signed` : `${good} pallets received · proof of delivery signed`, now);
  // 85% of pallet charges on intact pallets; the RM1,500 floor applies only to a clean run.
  const share = Math.round(good * PRICE_PER_PALLET * HAULIER_SHARE);
  const amount = held ? share : Math.max(share, HAULIER_FLOOR);
  s.payouts.push({ depId, haulierId: d.haulierId!, amount, status: "held" });
  alert(s, depId, "info", `Delivered. ${rm(amount)} ready to release to the lorry company${amount > share ? ` (85% + ${rm(amount - share)} top-up to the floor)` : ""}${held ? `; ${rm(Math.round(held * PRICE_PER_PALLET * HAULIER_SHARE))} withheld for ${held} held pallet(s)` : ""}.`, now);
}
