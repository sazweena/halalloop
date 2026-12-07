import { useEffect, useState } from "react";
import { encodePassport, type PassportData } from "../lib/passportLink";
import type { Booking, State } from "./types";

/** Set when a buyer has verified a passport (used to show the buyer view as done). */
export const VERIFIED_KEY = "halalloop:verified";

export function passportOf(s: State, b: Booking): PassportData {
  const sme = s.smes.find((x) => x.id === b.smeId)!;
  const d = s.departures.find((x) => x.id === b.depId)!;
  const h = s.hauliers.find((x) => x.id === d.haulierId);
  return {
    id: b.code, company: sme.company, product: sme.product, route: d.route, departure: d.date, pallets: b.pallets,
    cert: sme.certNo, lorry: h ? `${h.plate} (MS 2400-1)` : "To be assigned", events: b.chain,
  };
}

/** Full public link for a passport; the QR code points here. */
export function usePassportLink(s: State, b: Booking | undefined) {
  const [link, setLink] = useState("");
  const key = b ? b.id + ":" + b.chain.length : "";
  useEffect(() => {
    if (!b) return;
    let live = true;
    encodePassport(passportOf(s, b)).then((code) => {
      if (live) setLink(`${location.origin}${location.pathname}#/verify/${code}`);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return link;
}

export const BOOKING_STATUS: Record<Booking["status"], [string, string]> = {
  unpaid: ["Waiting for payment", "warn"],
  paid: ["Booked · waiting for pickup", "info"],
  loaded: ["On the lorry", "orange"],
  delivered: ["Delivered to port", "ok"],
  cancelled: ["Cancelled", ""],
};
