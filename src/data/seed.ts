import { sha256 } from "../lib/sha256";
import * as op from "./ops";
import type { State } from "./types";

// Demo data: fictional companies and people, so judges can click through a
// realistic week straight away. "Reset demo data" in the admin console rebuilds it.
export const DEMO_PASSWORD = "halal123";
export const DEMO_ACCOUNTS = [
  { role: "sme", email: "aida@halalloop.demo", label: "SME · Puan Aida", note: "Book pallets, pay, get the Halal Passport" },
  { role: "driver", email: "hafiz@halalloop.demo", label: "Driver · Hafiz", note: "Clean-lorry check, scan seals, deliver" },
  { role: "port", email: "aisyah@halalloop.demo", label: "Port · Aisyah", note: "Check seals, sign for the load" },
  { role: "admin", email: "ops@halalloop.demo", label: "HalalLoop admin", note: "Approve SMEs, plan lorries, pay out" },
] as const;

export const ROUTE = "Kedah Halal Park → Penang Port";
const DAY = 86_400_000;

/** Next Thursday 07:30 whose Tuesday 18:00 cut-off is still ahead of us. */
export function upcomingThursday(now: number) {
  const d = new Date(now);
  d.setHours(7, 30, 0, 0);
  d.setDate(d.getDate() + ((4 - d.getDay() + 7) % 7));
  let date = d.getTime();
  while (date - 37.5 * 3_600_000 <= now) date += 7 * DAY;
  return date;
}

export function buildSeed(now = Date.now()): State {
  const s: State = {
    version: 1, seq: 100, users: [], smes: [], hauliers: [], departures: [], bookings: [], seals: [], payouts: [], alerts: [],
  };
  const pass = sha256(DEMO_PASSWORD);
  const yr = 365 * DAY;
  const add = (id: string, company: string, owner: string, product: string, certNo: string, status: "approved" | "pending" | "halal_ready") =>
    s.smes.push({
      id, company, owner, park: "Kedah Halal Park", product, phone: "012-000 0000", certNo, certExpiry: certNo ? now + yr : 0,
      status, joined: now - 40 * DAY, halalReady: status === "halal_ready" ? { paid: false, stage: "enrolled" } : undefined,
    });
  add("SME-AIDA", "Aida Premium Sambal", "Puan Aida", "Sambal & chilli paste", "JAKIM-DEMO-0423", "approved");
  add("SME-KAP", "Kedah Ayam Proses", "Encik Rahman", "Frozen chicken nuggets", "JAKIM-DEMO-0311", "approved");
  add("SME-BH", "Bakeri Halia", "Cik Halia", "Biscuits & kuih", "JAKIM-DEMO-0588", "approved");
  add("SME-RU", "Rempah Utara Enterprise", "Encik Zul", "Spice blends", "JAKIM-DEMO-0702", "pending");
  add("SME-KML", "Kuih Mak Long", "Mak Long", "Frozen kuih", "", "halal_ready");

  s.hauliers.push(
    { id: "H-HAFIZ", name: "Hafiz Halal Haulage (demo)", ms2400: "MS2400-DEMO-17", expiry: now + 300 * DAY, plate: "WKA 4821", driver: "Hafiz" },
    { id: "H-UTARA", name: "Utara Lorry Services (demo)", ms2400: "MS2400-DEMO-09", expiry: upcomingThursday(now) - DAY, plate: "PKN 2290", driver: "Faizal" },
  );

  s.users.push(
    { id: "U-AIDA", email: DEMO_ACCOUNTS[0].email, name: "Puan Aida", role: "sme", pass, smeId: "SME-AIDA" },
    { id: "U-KAP", email: "rahman@halalloop.demo", name: "Encik Rahman", role: "sme", pass, smeId: "SME-KAP" },
    { id: "U-BH", email: "halia@halalloop.demo", name: "Cik Halia", role: "sme", pass, smeId: "SME-BH" },
    { id: "U-RU", email: "zul@halalloop.demo", name: "Encik Zul", role: "sme", pass, smeId: "SME-RU" },
    { id: "U-KML", email: "maklong@halalloop.demo", name: "Mak Long", role: "sme", pass, smeId: "SME-KML" },
    { id: "U-HAFIZ", email: DEMO_ACCOUNTS[1].email, name: "Hafiz", role: "driver", pass, haulierId: "H-HAFIZ" },
    { id: "U-AISYAH", email: DEMO_ACCOUNTS[2].email, name: "Aisyah", role: "port", pass },
    { id: "U-OPS", email: DEMO_ACCOUNTS[3].email, name: "HalalLoop Ops", role: "admin", pass },
  );

  const next = upcomingThursday(now);
  const mk = (id: string, date: number) =>
    s.departures.push({ id, code: "LORRY-" + id.slice(2), route: ROUTE, date, cutoff: date - 37.5 * 3_600_000, status: "open", stops: [], stopIndex: 0, rejected: [] });

  // Last week's lorry: already delivered and paid, so Puan Aida has a real passport.
  const past = next - 7 * DAY;
  mk("D-0412", past);
  const t0 = past - 3 * DAY;
  const b1 = op.book(s, "SME-AIDA", "D-0412", 4, t0); op.pay(s, b1.id, t0 + 60_000);
  const b2 = op.book(s, "SME-KAP", "D-0412", 4, t0 + 3_600_000); op.pay(s, b2.id, t0 + 3_700_000);
  const b3 = op.book(s, "SME-BH", "D-0412", 3, t0 + 7_200_000); op.pay(s, b3.id, t0 + 7_300_000);
  const pd = s.departures[0];
  op.closeBookings(s, "D-0412", past - 1.4 * DAY);
  op.assignLorry(s, "D-0412", "H-HAFIZ", past - 1.3 * DAY);
  op.cleanCheck(s, "D-0412", "seed", "Hafiz", past - 600_000);
  let t = past;
  for (const smeId of pd.stops)
    for (const b of s.bookings.filter((x) => x.depId === "D-0412" && x.smeId === smeId))
      for (const id of b.sealIds) op.scanAtPickup(s, "D-0412", id, "Hafiz", (t += 240_000));
  op.lockAndGo(s, "D-0412", "Hafiz", (t += 300_000));
  op.arrive(s, "D-0412", "Hafiz", (t += 2.5 * 3_600_000));
  for (const x of op.sealsOf(s, "D-0412")) op.portCheck(s, "D-0412", x.id, true, "Aisyah", (t += 60_000));
  op.signDelivery(s, "D-0412", "Aisyah", "seed", (t += 120_000));
  op.releasePayout(s, "D-0412", t + DAY);

  // This week's lorry: two SMEs already booked and paid (7/14). Puan Aida can book now.
  mk("D-0419", next);
  const nb1 = op.book(s, "SME-KAP", "D-0419", 4, now - 2 * DAY); op.pay(s, nb1.id, now - 2 * DAY + 60_000);
  const nb2 = op.book(s, "SME-BH", "D-0419", 3, now - DAY); op.pay(s, nb2.id, now - DAY + 60_000);
  s.alerts = s.alerts.filter((a) => a.depId !== "D-0412");
  return s;
}
