import * as op from "./ops";
import type { State } from "./types";

// The pitch-day story, worked out from the live data so the guide ticks itself.
export const VERIFIED_KEY = "halalloop:verified";

export interface StoryStep {
  n: number;
  title: string;
  who: string;
  done: boolean;
  view: "sme" | "admin";
  to: string;
}

export function story(s: State, verified: string | null): StoryStep[] {
  const notDone = s.departures.filter((d) => d.status !== "delivered").sort((a, b) => a.date - b.date);
  const delivered = s.departures.filter((d) => d.status === "delivered").sort((a, b) => b.date - a.date);
  // The lorry Puan Aida is on (or should book next).
  const withAida = notDone.find((d) => op.bookingsOf(s, d.id).some((b) => b.smeId === "SME-AIDA"));
  const d = withAida ?? notDone[0] ?? delivered[0];
  const b = d ? op.bookingsOf(s, d.id).find((x) => x.smeId === "SME-AIDA") : undefined;
  const st = d?.status ?? "open";
  const order = ["open", "closed", "assigned", "loading", "in_transit", "arrived", "delivered"];
  const at = order.indexOf(st);
  const payout = d ? s.payouts.find((p) => p.depId === d.id) : undefined;
  return [
    { n: 1, title: "Puan Aida books 4 pallets", who: "SME Portal", done: !!b, view: "sme", to: "/sme/book" },
    { n: 2, title: "She pays (money held until delivery)", who: "SME Portal", done: !!b && b.status !== "unpaid", view: "sme", to: "/sme/book" },
    { n: 3, title: "Ops closes bookings & assigns a certified lorry", who: "Operations", done: at >= 2, view: "admin", to: d ? `/ops/lorries/${d.id}` : "/ops/lorries" },
    { n: 4, title: "Run the trip: driver scans seals, port signs", who: "Operations · Live trip", done: at >= 6, view: "admin", to: d ? `/ops/trip/${d.id}` : "/ops/lorries" },
    { n: 5, title: "Release the lorry company's 85%", who: "Operations · Live trip", done: payout?.status === "released", view: "admin", to: d ? `/ops/trip/${d.id}` : "/ops/payouts" },
    { n: 6, title: "Open the Halal Passport as the buyer", who: "SME Portal · Documents", done: !!b && verified === b.code, view: "sme", to: b ? `/sme/documents/${b.id}` : "/sme/documents" },
  ];
}
