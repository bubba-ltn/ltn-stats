# Nerd Culture Stats (live)

Dynamic rebuild of lovethynerd.com/stats. Open `index.html` over HTTP (it also works from disk using the data baked in at build time).

| File | Purpose |
|---|---|
| `original.html` | Snapshot of the original page (design + markup source) |
| `update.mjs` | Pulls live data into `data.json` (Box Office Mojo, ESA, Circana, Wikipedia images, Twitch) |
| `facts.json` | Hand-curated figures with no feed (Newzoo, Pew, Census, league revenue, ESA economic impact). Edit when new reports publish |
| `gta.json` | Hand-curated GTA VI facts and sources |
| `build.mjs` | Builds `index.html` from `original.html` + data |
| `.github/workflows/refresh.yml` | Midnight-Eastern refresh + deploy to GitHub Pages |

Refresh locally: `node update.mjs && node build.mjs`

Twitch: create an app at dev.twitch.tv, then either copy `twitch.config.example.json` to `twitch.config.json` (git-ignored) or set repo secrets `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET`.

## ESRB icons
`assets/esrb/` holds ESRB's published vector rating icons (E, E10plus, T, M, AO, RP, RP-LM17). Open `assets/esrb/preview.html` to see them together. The page uses them for every game card and the GTA VI header; `esrb.json` caches each game's rating from esrb.org.
