import { GENESIS, hashEvent, type EventType, type LedgerEvent } from "./ledger";

// A Halal Passport travels inside its own link, so the QR opens on any phone
// (no shared server needed). The link carries the events plus a short hash of
// each one and the full final hash; the Verify page recomputes them.
export interface PassportData {
  id: string;
  company: string;
  product: string;
  route: string;
  departure: number;
  pallets: number;
  cert: string;
  lorry: string;
  events: LedgerEvent[];
}

interface Wire {
  v: 1;
  id: string; co: string; pr: string; ro: string; dp: number; n: number; ce: string; lo: string;
  ev: [EventType, number, string, string, string][]; // type, ts, by, detail, first 10 hex of hash
  root: string;
}

const b64url = (bytes: Uint8Array) => {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64url = (s: string) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function encodePassport(p: PassportData): Promise<string> {
  const wire: Wire = {
    v: 1, id: p.id, co: p.company, pr: p.product, ro: p.route, dp: p.departure, n: p.pallets, ce: p.cert, lo: p.lorry,
    ev: p.events.map((e) => [e.t, e.ts, e.by, e.d, e.hash.slice(0, 10)]),
    root: p.events.length ? p.events[p.events.length - 1].hash : GENESIS,
  };
  const bytes = new TextEncoder().encode(JSON.stringify(wire));
  return b64url(await pipe(bytes, new CompressionStream("deflate-raw")));
}

export interface VerifiedPassport extends Omit<PassportData, "events"> {
  events: (LedgerEvent & { ok: boolean })[];
  root: string;
  intact: boolean;
}

/** Rebuild the chain from the link and check every hash against what the link claims. */
export function verifyWire(w: Wire): VerifiedPassport {
  let prev = GENESIS;
  let intact = true;
  const events = w.ev.map(([t, ts, by, d, h]) => {
    const hash = hashEvent(prev, t, ts, by, d);
    const ok = intact && hash.slice(0, 10) === h;
    if (!ok) intact = false;
    const e = { t, ts, by, d, prev, hash, ok };
    prev = hash;
    return e;
  });
  if (prev !== w.root) intact = false;
  return { id: w.id, company: w.co, product: w.pr, route: w.ro, departure: w.dp, pallets: w.n, cert: w.ce, lorry: w.lo, events, root: w.root, intact };
}

export async function decodePassport(code: string): Promise<Wire> {
  const bytes = await pipe(unb64url(code), new DecompressionStream("deflate-raw"));
  return JSON.parse(new TextDecoder().decode(bytes)) as Wire;
}

export type { Wire };
