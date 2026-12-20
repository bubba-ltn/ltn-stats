// Quick Twitch-only snapshot for the Bible study slide: writes live-out/twitch-live.json (viewers, rank, time).
// Reuses scrape-twitch.mjs, the same scraper the daily refresh uses. Run by .github/workflows/twitch-live.yml.
import fs from 'node:fs';
import { scrapeTwitch } from './scrape-twitch.mjs';
const t = await scrapeTwitch({ gameName: 'Grand Theft Auto VI' });
if (!t.gta || !t.gta.viewers) throw new Error('Grand Theft Auto VI not found in the Twitch directory');
fs.mkdirSync('live-out', { recursive: true });
fs.writeFileSync('live-out/twitch-live.json', JSON.stringify({ game: t.gta.name, viewers: t.gta.viewers, rank: t.gta.gameRank, asOf: t.asOf }));
console.log('GTA VI viewers', t.gta.viewers, 'rank', t.gta.gameRank);
