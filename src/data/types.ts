import type { LedgerEvent } from "../lib/ledger";

export type Role = "sme" | "driver" | "port" | "admin";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  pass: string; // sha256 of the password (demo auth)
  smeId?: string;
  haulierId?: string;
}

export type SmeStatus = "pending" | "approved" | "rejected" | "halal_ready";

export interface Sme {
  id: string;
  company: string;
  owner: string;
  park: string;
  product: string;
  phone: string;
  certNo: string; // empty when the SME is not certified yet
  certExpiry: number; // epoch ms, 0 when none
  status: SmeStatus;
  joined: number;
  halalReady?: { paid: boolean; stage: "enrolled" | "training" | "applied" };
}

export interface Haulier {
  id: string;
  name: string;
  ms2400: string;
  expiry: number;
  plate: string;
  driver: string;
}

export type DepartureStatus = "open" | "closed" | "assigned" | "loading" | "in_transit" | "arrived" | "delivered";

export interface Departure {
  id: string;
  code: string;
  route: string;
  date: number;
  cutoff: number;
  status: DepartureStatus;
  haulierId?: string;
  stops: string[]; // SME ids in pickup order
  stopIndex: number;
  cleanPhoto?: string;
  rejected: string[]; // unknown seal codes refused by the driver
  pod?: { name: string; signature: string; at: number };
}

export type BookingStatus = "unpaid" | "paid" | "loaded" | "delivered" | "cancelled";

export interface Booking {
  id: string;
  code: string;
  depId: string;
  smeId: string;
  pallets: number;
  total: number;
  status: BookingStatus;
  created: number;
  sealIds: string[];
  chain: LedgerEvent[];
}

export type SealStatus = "issued" | "loaded" | "intact" | "broken";

export interface Seal {
  id: string;
  bookingId: string;
  status: SealStatus;
}

export interface Payout {
  depId: string;
  haulierId: string;
  amount: number;
  status: "held" | "released";
  releasedAt?: number;
}

export interface Alert {
  id: string;
  ts: number;
  depId: string;
  level: "warn" | "bad" | "info";
  text: string;
  open: boolean;
}

export interface State {
  version: number;
  seq: number;
  users: User[];
  smes: Sme[];
  hauliers: Haulier[];
  departures: Departure[];
  bookings: Booking[];
  seals: Seal[];
  payouts: Payout[];
  alerts: Alert[];
}
