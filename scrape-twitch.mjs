// Scrapes Twitch's public category directory (what a logged-out visitor sees) with a headless browser.
// Needs: npm i playwright && npx playwright install chromium   (the GitHub workflow does this).
// The directory shows VIEWERS per category but not a channel count, so only viewers are captured.
// NOTE: Twitch's terms restrict automated access and datacenter IPs may be bot-blocked; on any failure
// update.mjs keeps the previous snapshot.
const toNum = s => { const m = String(s).trim().match(/^([\d.,]+)\s*([KM]?)$/i); if (!m) return null; const n = parseFloat(m[1].replace(/,/g, '')); return Math.round(n * (m[2].toUpperCase() === 'M' ? 1e6 : m[2].toUpperCase() === 'K' ? 1e3 : 1)); };

// Categories that are not games (excluded from the "game categories" ranking)
export const NON_GAME = new Set(['just chatting', 'irl', 'music', 'music & djs', 'art', 'sports', 'special events', 'slots', 'virtual casino', 'casino', 'gambling', 'always on', 'talk shows & podcasts', 'asmr', 'pools, hot tubs, and beaches', 'politics', 'science & technology', 'software and game development', 'food & drink', 'travel & outdoors', 'fitness & health', 'makers & crafting', 'beauty & body art', 'animals, aquariums, and zoos', 'just sleeping', 'watch parties', 'shopping', 'games + demos', 'crypto', 'dj']);

// Runs inside the page: one entry per category card with name, viewers text and box-art URL.
export const EXTRACT = () => {
  const cats = [], seen = new Set();
  document.querySelectorAll('a[href^="/directory/category/"]').forEach(a => {
    const slug = a.getAttribute('href'); if (seen.has(slug)) return;
    let el = a; for (let i = 0; i < 8 && el; i++) { if (/viewers/i.test(el.innerText || '')) break; el = el.parentElement; }
    if (!el) return;
    const inner = el.innerText || '', m = inner.match(/([\d.,]+[KM]?)\s+viewers/i);
    const name = inner.split('\n').map(s => s.trim()).filter(Boolean).find(l => !/^(NEW|LIVE)$/i.test(l) && !/viewers/i.test(l));
    const img = a.querySelector('img') || el.querySelector('img');
    if (!m || !name) return;
    seen.add(slug);
    cats.push({ name, viewersText: m[1], slug: slug.split('/').pop(), art: img ? img.src : null });
  });
  return cats;
};

export function shape(cats, gameName = 'Grand Theft Auto VI') {
  const rows = cats.map(c => ({ name: c.name, viewers: toNum(c.viewersText), art: c.art, slug: c.slug })).filter(r => r.viewers != null);
  rows.sort((a, b) => b.viewers - a.viewers);
  const all = rows.map((r, i) => ({ ...r, overallRank: i + 1 }));
  const games = all.filter(r => !NON_GAME.has(r.name.toLowerCase())).map((r, i) => ({ ...r, rank: i + 1 }));
  const g = all.find(r => r.name.toLowerCase() === gameName.toLowerCase());
  const gameRank = g ? (games.find(x => x.name === g.name) || {}).rank || null : null;
  const nonGameAhead = g ? all.filter(r => r.overallRank < g.overallRank).map(r => r.name) : [];
  return { top: games.slice(0, 10).map(r => ({ name: r.name, viewers: r.viewers, art: r.art, rank: r.rank, overallRank: r.overallRank })), gta: g ? { name: g.name, viewers: g.viewers, art: g.art, overallRank: g.overallRank, gameRank } : null, nonGameAhead, captured: all.length };
}

export async function scrapeTwitch({ gameName = 'Grand Theft Auto VI' } = {}) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 1000 }, locale: 'en-US' })).newPage();
    await page.goto('https://www.twitch.tv/directory?sort=VIEWER_COUNT', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(7000);
    if (!(await page.evaluate(() => document.body.innerText.includes('Viewers (High to Low)')))) {
      await page.getByText('Recommended For You', { exact: true }).first().click({ timeout: 15000 });
      await page.getByText('Viewers (High to Low)', { exact: true }).first().click({ timeout: 15000 });
      await page.waitForTimeout(5000);
    }
    const cats = await page.evaluate(EXTRACT);
    if (cats.length < 8) throw new Error('directory parse found ' + cats.length + ' categories');
    const s = shape(cats, gameName);
    return { configured: true, mode: 'scrape', asOf: new Date().toISOString(), source: 'twitch.tv/directory (public page)', games: s.top, gta: s.gta, nonGameAhead: s.nonGameAhead, categoriesCaptured: s.captured };
  } finally { await browser.close(); }
}
