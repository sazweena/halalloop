# HalalLoop

Shared halal-certified lorries for small halal exporters: book by the pallet, ride an MS 2400-certified lorry, and get a Halal Passport your buyer can verify.

**Live demo:** https://sazweena.github.io/halalloop/

## Who uses it

| Role | Demo login | What they do |
|---|---|---|
| SME (Puan Aida) | `aida@halalloop.demo` | Book pallets, pay, print seal tags, share the Halal Passport |
| Driver (Hafiz) | `hafiz@halalloop.demo` | Clean-lorry check, scan every seal, lock the door, deliver |
| Port consolidator (Aisyah) | `aisyah@halalloop.demo` | Check seals are intact, sign proof of delivery |
| HalalLoop admin | `ops@halalloop.demo` | Approve SMEs, close bookings, assign certified lorries, release payouts, view the ledger |
| Buyer (anyone) | no login | Scan the passport QR and see whether the record is intact |

The password for every demo account is `halal123`. On the login page, tap a demo account to sign in without typing.

## 90-second pitch-day demo

1. **SME:** log in as Puan Aida → **Book** 4 pallets. The screen shows RM177 vs RM257 and a 31% saving. **Pay**, and the numbered seal tags appear.
2. **Admin:** go to **Lorries & routes** → this week's lorry → **Close bookings & plan route** → **Assign lorry**. The fill bar shows 11/14.
3. **Driver:** use the sample photo → tick "no non-halal goods" → **Start pickups**. Tap "try loading an unknown pallet" to show it gets refused, then scan or tap every seal → **Lock door & drive** → **Arrived**.
4. **Port:** open the load → mark each seal **Intact** → sign → **Sign proof of delivery**.
5. **Admin:** go to **Payouts** → release the 85% share to the lorry company.
6. **Buyer:** on Puan Aida's shipment, scan the Halal Passport QR with any phone. It shows **Record intact**. Tap "Simulate an edit", and the record is flagged as changed.

To start from the beginning again, use **Admin → Settings → Reset demo data**.

## Run locally

```bash
npm install
npm run dev      # development
npm test         # pricing, ledger and full-run tests
npm run build && npm run preview   # production build, works offline
```

## How it is built

- React + TypeScript (Vite), installable as a phone app (PWA), and it works offline after the first visit.
- `src/lib/pricing.ts` holds the single set of numbers from the business model: RM177/pallet, 15% commission, RM10 booking fee, 85% to the lorry company.
- `src/lib/ledger.ts` is the tamper-evident halal ledger. It is a SHA-256 hash chain: each step stores the fingerprint of the step before it. `src/lib/passportLink.ts` puts the passport inside its own QR link, so the buyer can verify it with no account.
- `src/data/ops.ts` holds every business rule. Some examples:
  - only verified SMEs can book
  - lorries with expired MS 2400 certificates can't be assigned
  - unknown seals are refused
  - the port signs before payment is released
- `src/data/store.ts` is the storage adapter. In this build, data lives in the browser, so the demo works with no server.

## Going live: what changes

| Today (demo) | Production |
|---|---|
| Data saved in the browser | Cloud database behind the same `ops` functions |
| Demo sign-in | Real authentication (email/phone OTP) |
| Simulated payments | Licensed payment partner holding funds until delivery (FPX / DuitNow) |
| Hash-chained ledger | Same chain, with fingerprints anchored to a public blockchain |
| Certificate checked by staff on JAKIM's directory | Same check, automated when an API is available |

HalalLoop never issues halal certificates. JAKIM certifies the product; we protect it on the road.
