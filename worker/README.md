# Live Twitch viewer count (Cloudflare Worker)

The Bible study slide (`/bible-study/`, slide 4) can show a live viewer count. GitHub Pages can't hold a Twitch key,
so this tiny Worker does the lookup with the official Twitch API and returns only the numbers.

## Set it up once (about 10 minutes, free)
1. Create a Twitch developer app at https://dev.twitch.tv/console/apps (category: Website Integration). Copy the **Client ID** and make a **Client Secret**.
2. In Cloudflare: **Workers & Pages → Create → Worker**. Name it `twitch-live`. Deploy the starter, then **Edit code**, paste all of `twitch-live.js`, and **Deploy**.
3. In the Worker: **Settings → Variables and Secrets**. Add two **Secrets**: `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET`.
   Optional: a plain variable `ALLOWED_ORIGIN` if the site's address ever changes (default `https://stats.lovethynerd.com`).
4. Open the Worker's address (like `https://twitch-live.<you>.workers.dev`). You should see JSON with `viewers`, `channels`, `rank`.
5. Put that address into `bible-study/index.html`, in the line `var TWITCH_LIVE_URL = '';`, then commit and push.

## Notes
- The answer is cached for 60 seconds, so Twitch is called about once a minute at most.
- Only your site's address is allowed to read it (CORS).
- The count adds up the top ~4,400 channels (free plan limit), so it can sit slightly under Twitch's own total. The slide shows it with a "~".
- Privacy: visitors' addresses go to Cloudflare when the slide loads the count. Add Cloudflare to your privacy notice if the site has one.
- If the Worker is unreachable, the slide keeps the daily number from `data.json`.
