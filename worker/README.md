# Presenter relay (Cloudflare Worker + D1)

Lets the phone's presenter screen (`/bible-study/presenter.html`) move the main deck on another computer.
It stores only the current slide number per secret pairing code. Free Cloudflare plan is plenty.

**Deployed as:** Worker `ltn-deck-relay` with D1 database `ltn-deck-relay-db` (binding `DB`) in the LTN Cloudflare account.
Address: `https://ltn-deck-relay.ltn-tv-admin.workers.dev` (set in `bible-study/config.js`).

## Rebuild from scratch
1. D1: create a database, then run in its Console:
   `CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, i INTEGER NOT NULL DEFAULT 0, s TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL DEFAULT 0, ph INTEGER NOT NULL DEFAULT 0, u INTEGER NOT NULL DEFAULT 0);`
2. Workers: create a Worker, paste `relay.js`, deploy. Settings, Bindings: add a **D1 database** binding named `DB`.
3. (Optional) Settings, Variables: `ALLOWED_ORIGIN` = the site address(es), comma separated.

## Using it
1. Open the deck on the presenting computer, tap **Phone** (or press **P**): a QR code appears.
2. Scan it with your phone. The presenter screen opens already paired and shows "Connected".
3. Present. Back/Next on the phone moves the big screen; moving the big screen (clicker, keys) moves the phone, within about a second.

## Notes
- Only your site (`ALLOWED_ORIGIN`) may use it. Requests are tiny and checked; rooms idle for 2 days are cleaned up.
- Visitors' addresses go to Cloudflare while a code is active. Add Cloudflare to your privacy notice if the site has one.
