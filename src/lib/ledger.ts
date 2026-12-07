import { sha256 } from "./sha256";

// Tamper-evident halal ledger: every event stores the hash of the one before it,
// so changing any past event breaks every hash after it (blockchain-style chain).
export type EventType =
  | "cert_checked" | "booked" | "paid" | "seals_issued" | "lorry_assigned" | "clean_check"
  | "seal_pickup" | "seal_rejected" | "door_locked" | "departed" | "door_alert" | "arrived"
  | "seal_intact" | "seal_broken" | "delivered" | "payout";

export interface LedgerEvent {
  t: EventType;
  ts: number; // epoch ms
  by: string; // who recorded it
  d: string; // detail
  prev: string;
  hash: string;
}

export const GENESIS = "0".repeat(64);

export const EVENT_LABEL: Record<EventType, string> = {
  cert_checked: "Halal certificate checked",
  booked: "Pallets booked",
  paid: "Payment held safely",
  seals_issued: "Numbered tamper-evident seals issued",
  lorry_assigned: "Halal-certified lorry assigned",
  clean_check: "Clean-lorry check passed",
  seal_pickup: "Seal scanned at pickup",
  seal_rejected: "Unknown pallet refused",
  door_locked: "Door locked between stops",
  departed: "Left for the port",
  door_alert: "Door alert raised",
  arrived: "Arrived at the port",
  seal_intact: "Seal intact at the port",
  seal_broken: "Seal found broken",
  delivered: "Signed for at the port",
  payout: "Lorry company paid",
};

export const EVENT_ICON: Partial<Record<EventType, string>> = {
  cert_checked: "🛡️", booked: "📦", paid: "💳", seals_issued: "🏷️", lorry_assigned: "🚛",
  clean_check: "🧼", seal_pickup: "📷", seal_rejected: "⛔", door_locked: "🔒", departed: "🛣️",
  door_alert: "⚠️", arrived: "⚓", seal_intact: "✅", seal_broken: "❌", delivered: "✍️", payout: "💸",
};

export function hashEvent(prev: string, t: string, ts: number, by: string, d: string) {
  return sha256([prev, t, ts, by, d].join("|"));
}

export function append(chain: LedgerEvent[], t: EventType, by: string, d: string, ts = Date.now()): LedgerEvent[] {
  const prev = chain.length ? chain[chain.length - 1].hash : GENESIS;
  return [...chain, { t, ts, by, d, prev, hash: hashEvent(prev, t, ts, by, d) }];
}

/** Recompute every hash. Returns the index of the first bad event, or -1 if intact. */
export function firstBroken(chain: LedgerEvent[]): number {
  let prev = GENESIS;
  for (let i = 0; i < chain.length; i++) {
    const e = chain[i];
    if (e.prev !== prev || hashEvent(prev, e.t, e.ts, e.by, e.d) !== e.hash) return i;
    prev = e.hash;
  }
  return -1;
}
