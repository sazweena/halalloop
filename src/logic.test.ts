import { describe, expect, it } from "vitest";
import { firstBroken } from "./lib/ledger";
import { decodePassport, encodePassport, verifyWire } from "./lib/passportLink";
import { quote, tripEconomics } from "./lib/pricing";
import { sha256 } from "./lib/sha256";
import * as op from "./data/ops";
import { buildSeed } from "./data/seed";

describe("pricing matches the deck", () => {
  it("one lorry trip at 80% fill", () => {
    const t = tripEconomics(11.2, 2.8);
    expect(Math.round(t.bookings)).toBe(1982);
    expect(Math.round(t.haulier)).toBe(1685);
    expect(Math.round(t.commission)).toBe(297);
    expect(Math.round(t.costs)).toBe(58);
    expect(Math.round(t.keep)).toBe(267);
  });
  it("SME saves RM80 a pallet (31%)", () => {
    const q = quote(4);
    expect(q.saving).toBe(320);
    expect(Math.round(q.savingPct * 100)).toBe(31);
    expect(q.total).toBe(4 * 177 + 10);
  });
});

describe("sha256", () => {
  it("matches the standard test vector", () => {
    expect(sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });
});

describe("full weekly run", () => {
  it("books, scans, delivers, pays, and keeps an intact ledger", async () => {
    const s = buildSeed();
    const b = op.book(s, "SME-AIDA", "D-0419", 4);
    op.pay(s, b.id);
    expect(op.palletsOn(s, "D-0419")).toBe(11);
    op.closeBookings(s, "D-0419");
    op.assignLorry(s, "D-0419", "H-HAFIZ");
    op.cleanCheck(s, "D-0419", "photo", "Hafiz");
    expect(op.scanAtPickup(s, "D-0419", "HL-9999", "Hafiz").ok).toBe(false);
    for (const seal of op.sealsOf(s, "D-0419")) op.scanAtPickup(s, "D-0419", seal.id, "Hafiz");
    op.lockAndGo(s, "D-0419", "Hafiz");
    op.arrive(s, "D-0419", "Hafiz");
    for (const seal of op.sealsOf(s, "D-0419")) op.portCheck(s, "D-0419", seal.id, true, "Aisyah");
    op.signDelivery(s, "D-0419", "Aisyah", "sig");
    expect(s.payouts.find((p) => p.depId === "D-0419")!.amount).toBe(Math.round(11 * 177 * 0.85));
    op.releasePayout(s, "D-0419");

    const mine = s.bookings.find((x) => x.id === b.id)!;
    expect(firstBroken(mine.chain)).toBe(-1);
    expect(mine.chain.some((e) => e.t === "seal_rejected")).toBe(true);

    const code = await encodePassport({ id: mine.code, company: "Aida", product: "Sambal", route: "R", departure: 1, pallets: 4, cert: "C", lorry: "L", events: mine.chain });
    const wire = await decodePassport(code);
    expect(verifyWire(wire).intact).toBe(true);
    wire.ev[3][3] = "edited detail"; // tamper with one past step
    const v = verifyWire(wire);
    expect(v.intact).toBe(false);
    expect(v.events[3].ok).toBe(false);
  });

  it("blocks bad actions with clear messages", () => {
    const s = buildSeed();
    expect(() => op.book(s, "SME-RU", "D-0419", 2)).toThrow(/verified/);
    expect(() => op.book(s, "SME-AIDA", "D-0419", 9)).toThrow(/1 to 6/);
    const b = op.book(s, "SME-AIDA", "D-0419", 6);
    op.pay(s, b.id);
    expect(op.palletsOn(s, "D-0419")).toBe(13);
    op.closeBookings(s, "D-0419");
    expect(() => op.assignLorry(s, "D-0419", "H-UTARA")).toThrow(/expires/);
  });

  it("seed history has an intact delivered passport", () => {
    const s = buildSeed();
    const past = s.bookings.find((x) => x.depId === "D-0412" && x.smeId === "SME-AIDA")!;
    expect(past.status).toBe("delivered");
    expect(firstBroken(past.chain)).toBe(-1);
  });
});
