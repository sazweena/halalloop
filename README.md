# HalalLoop

Shared halal-certified lorries for small halal exporters: book by the pallet, ride an MS 2400-certified lorry, and get a Halal Passport your buyer can verify.

**Live demo:** https://sazweena.github.io/halalloop/

## Two views

| View | What it shows | One-click entry |
|---|---|---|
| **SME Portal** (Puan Aida, sambal maker) | The value: book pallets on a shared certified lorry, RM177 vs RM257, pay a fixed price, get seal tags and a Halal Passport | Landing page → "Open SME Portal", or `#/demo/sme` |
| **Operations Control Tower** (HalalLoop team) | How it works: to-do list, load board, **Live trip** (driver and port steps), SME certificate approval, lorry partners, payouts, halal ledger | Landing page → "Open Operations", or `#/demo/ops` |
| Buyer (no login) | Scan the passport QR → "Record intact" / tamper test | `#/verify` |

Use the switch at the top to jump between the two views at any time. The **Guide** button shows the next step of the demo story, with a Go button.

## Pitch-day demo (about 2 minutes)

1. **SME Portal → Book a lorry:** 4 pallets, RM718 total, 31% saved → Continue → Pay.
2. **Operations → Lorries:** close bookings → assign a certified lorry (an expired MS 2400 lorry is blocked) → **Run the live trip**.
3. **Live trip:**
   1. clean-lorry check
   2. tap "Test: unknown pallet" to show the refusal
   3. scan all seals → lock & go → arrive
   4. port marks the seals intact → signs → release the 85% payout
4. **SME Portal → Documents & passport:** "Open as the buyer", or scan the QR with any phone → **Record intact** → "Simulate an edit" → flagged.

Use **↺ Reset** in the top bar to start again. The demo log-in password is `halal123`.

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
