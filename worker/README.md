# Presenter relay (Cloudflare Worker)

Lets the phone's presenter screen (`/bible-study/presenter.html`) move the main deck on another computer.
It passes around only slide numbers, per secret pairing code. Free Cloudflare plan is plenty.

## Deploy once (about 10 minutes)
You need Node.js and a free Cloudflare account.

```powershell
cd worker
npx wrangler login
npx wrangler deploy
```
Wrangler prints an address like `https://ltn-deck-relay.<your-name>.workers.dev`.

Then open `bible-study/config.js` and set:
```js
window.DECK_RELAY = 'wss://ltn-deck-relay.<your-name>.workers.dev';
```
(use `wss://` plus the same host), commit and push. Done.

## Using it
1. Open the deck on the presenting computer, tap **Phone** (or press **P**): a QR code appears.
2. Scan it with your phone. The presenter screen opens already paired and shows "Connected".
3. Present. Back/Next on the phone moves the big screen; moving the big screen (clicker, keys) moves the phone.

## Notes
- Only your site (`ALLOWED_ORIGIN` in `wrangler.toml`) may connect.
- Each room holds at most 8 connections and 30 messages per 5 seconds per connection.
- Messages are never logged or stored apart from the last slide number.
- Visitors' addresses go to Cloudflare while a code is active. Add Cloudflare to your privacy notice if the site has one.
