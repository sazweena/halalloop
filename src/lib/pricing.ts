// One source of truth for money. These match the Shark Tank deck model.
export const PRICE_PER_PALLET = 177; // what an SME pays on a shared HalalLoop lorry
export const OWN_LORRY_PER_PALLET = 257; // half-empty lorry booked alone (comparison)
export const COMMISSION_RATE = 0.15; // HalalLoop keeps 15%
export const HAULIER_SHARE = 0.85; // lorry company gets 85%, paid within 48 h
export const BOOKING_FEE = 10; // per SME per weekly departure
export const LORRY_CAPACITY = 14; // pallets
export const HALAL_READY_FEE = 500; // RM, partner keeps RM200
export const HALAL_READY_PARTNER_SHARE = 200;
export const PAYMENT_INSURANCE_RATE = 0.018; // 1.5% payment + 0.3% insurance
export const SEAL_COST_PER_PALLET = 2;

export const rm = (n: number, dp = 0) =>
  (n < 0 ? "−RM" : "RM") + Math.abs(n).toLocaleString("en-MY", { minimumFractionDigits: dp, maximumFractionDigits: dp });

export function quote(pallets: number) {
  const palletTotal = pallets * PRICE_PER_PALLET;
  const total = palletTotal + BOOKING_FEE;
  const ownLorry = pallets * OWN_LORRY_PER_PALLET;
  const saving = ownLorry - palletTotal;
  return { pallets, palletTotal, bookingFee: BOOKING_FEE, total, ownLorry, saving, savingPct: saving / ownLorry };
}

/** Money for one lorry trip, given the pallets on board and how many SMEs booked. */
export function tripEconomics(pallets: number, smes: number) {
  const bookings = pallets * PRICE_PER_PALLET;
  const haulier = bookings * HAULIER_SHARE;
  const commission = bookings * COMMISSION_RATE;
  const fees = smes * BOOKING_FEE;
  const costs = bookings * PAYMENT_INSURANCE_RATE + pallets * SEAL_COST_PER_PALLET;
  return { bookings, haulier, commission, fees, costs, keep: commission + fees - costs, fill: pallets / LORRY_CAPACITY };
}

/** RM guaranteed to the lorry company per run; a run leaves at DISPATCH_MIN+ pallets, where 85% already covers it. */
export const HAULIER_FLOOR = 1500;
export const DISPATCH_MIN = 10;
