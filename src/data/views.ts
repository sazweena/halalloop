import type { LoadSlot } from "../components/three/LoadScene";
import type { RouteProps } from "../components/three/RouteScene";
import * as op from "./ops";
import type { Departure, State } from "./types";

const PALETTE = ["#2e5aac", "#12805c", "#455a64", "#7c4dbd", "#0f7d8c", "#b0476b"];
export const MINE_COLOR = "#f2541b";

/** Stable colour per SME so the same company looks the same everywhere. */
export function smeColor(s: State, smeId: string) {
  const i = s.smes.findIndex((x) => x.id === smeId);
  return PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
}

/** The 14 pallet spaces of a lorry, in booking order. `previewMine` adds not-yet-booked pallets for the current SME. */
export function slotsFor(s: State, depId: string, mySmeId?: string, previewMine = 0): LoadSlot[] {
  const out: LoadSlot[] = [];
  for (const b of op.bookingsOf(s, depId)) {
    const mine = b.smeId === mySmeId;
    const company = op.sme(s, b.smeId).company;
    for (const sid of b.sealIds.length ? b.sealIds : Array.from({ length: b.pallets }, () => "")) {
      const st = s.seals.find((x) => x.id === sid)?.status;
      out.push({ color: mine ? MINE_COLOR : smeColor(s, b.smeId), label: company, mine, sealed: !!sid && st !== undefined });
    }
  }
  for (let i = 0; i < previewMine; i++) out.push({ color: MINE_COLOR, label: "You", mine: true, sealed: false });
  return out.slice(0, 14);
}

/** Everything the 3D route view needs for one departure. */
export function routeFor(s: State, d: Departure): RouteProps {
  const stops = d.stops.length ? d.stops : [...new Set(op.bookingsOf(s, d.id).map((b) => b.smeId))];
  const seals = op.sealsOf(s, d.id);
  const doneStop = (smeId: string) => {
    const mine = seals.filter((z) => s.bookings.find((b) => b.id === z.bookingId)?.smeId === smeId);
    return mine.length > 0 && mine.every((z) => z.status !== "issued");
  };
  const phase: RouteProps["phase"] =
    d.status === "loading" ? "loading" :
    d.status === "in_transit" ? "transit" :
    d.status === "arrived" || d.status === "delivered" ? "arrived" : "idle";
  const done = stops.map(doneStop);
  const firstOpen = done.indexOf(false);
  return {
    stops: stops.map((id, i) => ({ name: op.sme(s, id).company, done: done[i] })),
    phase,
    stopIndex: firstOpen < 0 ? Math.max(0, stops.length - 1) : firstOpen,
    locked: d.status === "in_transit",
    // A refused pallet is a control working, not a breach; only broken seals / route issues turn the map red.
    alert: s.alerts.some((a) => a.depId === d.id && a.open && a.level === "bad" && !/refused/i.test(a.text)),
  };
}
