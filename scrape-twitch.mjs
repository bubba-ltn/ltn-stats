// Scrapes Twitch's public category directory (what a logged-out visitor sees) with a headless browser.
// Needs: npm i playwright && npx playwright install chromium   (the GitHub workflow does this).
// The directory shows VIEWERS per category but not a channel count, so only viewers are captured.
// NOTE: Twitch's terms restrict automated access and datacenter IPs may be bot-blocked; on any failure
// update.mjs keeps the previous snapshot.
const toNum = s => { const m = String(s).trim().match(/^([\d.,]+)\s*([KM]?)$/i); if (!m) return null; const n = parseFloat(m[1].replace(/,/g, '')); return Math.round(n * (m[2].toUpperCase() === 'M' ? 1e6 : m[2].toUpperCase() === 'K' ? 1e3 : 1)); };

export function parseDirectory(text) {
  const i = text.indexOf('Viewers (High to Low)');
  const s = i >= 0 ? text.slice(i) : text;
  const re = /\n([^\n]+)\n\n([\d.,]+[KM]?) viewers/g;
  const rows = []; let m;
  while ((m = re.exec(s)) && rows.length < 100) { const v = toNum(m[2]); if (v != null) rows.push({ name: m[1].trim(), viewers: v }); }
  return rows;
}

export async function scrapeTwitch({ gameName = 'Grand Theft Auto VI' } = {}) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 1000 }, locale: 'en-US' })).newPage();
    await page.goto('https://www.twitch.tv/directory', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(6000);
    await page.getByText('Recommended For You', { exact: true }).first().click({ timeout: 15000 });
    await page.getByText('Viewers (High to Low)', { exact: true }).first().click({ timeout: 15000 });
    await page.waitForTimeout(5000);
    const text = await page.evaluate(() => document.body.innerText);
    const rows = parseDirectory(text);
    if (rows.length < 5) throw new Error('directory parse found ' + rows.length + ' rows');
    rows.sort((a, b) => b.viewers - a.viewers);
    const ranked = rows.map((r, i) => ({ ...r, rank: i + 1 }));
    const gta = ranked.find(r => r.name.toLowerCase() === gameName.toLowerCase()) || null;
    return { configured: true, mode: 'scrape', asOf: new Date().toISOString(), source: 'twitch.tv/directory (public page)', top5: ranked.slice(0, 5), gta: gta && { name: gta.name, viewers: gta.viewers, listRank: gta.rank } };
  } finally { await browser.close(); }
}
