// Looks up ESRB ratings on esrb.org's public search page (what a visitor sees).
// Used two ways: by update.mjs through Playwright (best effort, only for titles missing from esrb.json)
// and by hand through any browser automation that can call page.evaluate(EXTRACT).
// Results are cached in esrb.json so the page never depends on ESRB being reachable.

export const CODE = { 'Everyone': 'E', 'Everyone 10+': 'E10+', 'Teen': 'T', 'Mature 17+': 'M', 'Adults Only 18+': 'AO', 'Rating Pending': 'RP' };
export const LABEL = { E: 'EVERYONE', 'E10+': 'EVERYONE 10+', T: 'TEEN', M: 'MATURE 17+', AO: 'ADULTS ONLY 18+', RP: 'RATING PENDING' };
export const norm = s => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
export const searchUrl = t => 'https://www.esrb.org/search/?searchKeyword=' + encodeURIComponent(t) + '&platform=All%20Platforms&rating=E%2CE10%2B%2CT%2CM%2CAO&descriptor=All%20Content&pg=1&searchType=LatestRatings&timeFrame=All&ratingsearch=';

// Runs inside the page: every result row with its rating icon, descriptors, interactive elements and summary.
export const EXTRACT = () => {
  const rows = [];
  document.querySelectorAll('tr').forEach(tr => {
    const img = tr.querySelector('img[alt]'); const syn = tr.querySelector('.synopsis');
    if (!img || !syn || !/\/(E10\+|E10plus|E|T|M|AO|RP)\.svg/.test(img.getAttribute('src') || '')) return;
    const tds = tr.querySelectorAll('td');
    const i = syn.querySelector('i');
    rows.push({
      title: i ? i.textContent.trim() : '',
      alt: img.alt.trim(),
      descriptors: (tds[1] ? tds[1].innerText : '').split('\n').map(s => s.trim()).filter(Boolean),
      interactive: [...(tds[2] ? tds[2].querySelectorAll('p') : [])].map(p => p.innerText.replace(/\s+/g, ' ').replace(/\s*\(.*$/, '').trim()).filter(Boolean),
      summary: syn.innerText.replace(/\s+/g, ' ').trim(),
    });
  });
  return rows;
};

// Pick the best row for a requested title (exact normalized title first, then a "title + number/subtitle" starts-with match).
export function pick(rows, want, aliases = {}) {
  const w = norm(aliases[want] || want);
  const exact = rows.find(r => norm(r.title) === w);
  if (exact) return exact;
  // Franchise-style titles (e.g. 'World of Warcraft'): accept when every ESRB entry starting with the title has the same rating.
  // ESRB sometimes prefixes the publisher (e.g. 'EA SPORTS MADDEN NFL 27'): accept a title that ends with ours.
  const suffix = rows.find(r => (' ' + norm(r.title)).endsWith(' ' + w) && w.split(' ').length >= 3);
  if (suffix) return suffix;
  const fam = rows.filter(r => norm(r.title).startsWith(w + ' '));
  if (fam.length >= 2 && fam.every(r => r.alt === fam[0].alt)) return { ...fam[0], title: fam[0].title };
  return null;
}

export function shape(row) {
  const rating = CODE[row.alt] || null;
  if (!rating) return null;
  return { rating, label: LABEL[rating], descriptors: row.descriptors.filter(d => !/^no descriptors$/i.test(d)), interactive: row.interactive, summary: row.summary, esrbTitle: row.title };
}

export async function lookupEsrb(titles, aliases = {}) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const out = {};
  try {
    const page = await (await browser.newContext({ viewport: { width: 1300, height: 900 }, locale: 'en-US' })).newPage();
    for (const t of titles) {
      try {
        await page.goto(searchUrl(aliases[t] || t), { waitUntil: 'domcontentloaded', timeout: 45000 });
        await page.waitForSelector('.synopsis', { timeout: 15000 }).catch(() => {});
        const row = pick(await page.evaluate(EXTRACT), t, aliases);
        const s = row && shape(row);
        if (s) out[t] = s;
      } catch (e) { /* leave missing */ }
      await page.waitForTimeout(1200);
    }
  } finally { await browser.close(); }
  return out;
}
