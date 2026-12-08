// Nightly GTA VI sales check, no API keys: reads Take-Two's public investor-relations press releases
// (plain HTTP, no browser needed) and pulls out the sentences that mention GTA VI together with a
// dollar or unit figure, plus a few recent headlines from Google News (a public RSS feed).
// Nothing here overwrites the hand-checked numbers in gta.json: results land in data.gta.auto and are
// shown on the page as "Latest from Take-Two" / "In the news". On any failure update.mjs keeps the previous snapshot.
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; LoveThyNerdStats/1.0; +https://stats.lovethynerd.com)' };
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
const strip = h => h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&#x27;|&#39;|&rsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const GTA = /grand theft auto\s*(vi\b|6\b)|gta\s*(vi\b|6\b)/i;
const FIGURE = /\$\s?[\d.,]+\s?(billion|million|bn|m|b)\b|[\d.,]+\s?(billion|million)\s+(units|copies|players|downloads)/i;

export function parseDate(text) { // "NEW YORK --(BUSINESS WIRE)--Nov. 20, 2026--"
  const m = text.match(/--\s*(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2}),\s+(\d{4})\s*--/i);
  return m ? new Date(Date.UTC(+m[3], MONTHS[m[1].toLowerCase()], +m[2])).toISOString().slice(0, 10) : null;
}
export function gtaSentences(text, max = 3) {
  const body = text.replace(/^.*?--\s*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},\s+\d{4}\s*--/i, '');
  const sents = body.split(/(?<=[.!?])\s+(?=[A-Z"])/).map(s => s.trim()).filter(s => s.length > 40 && s.length < 420);
  const seen = new Set();
  return sents.filter(s => GTA.test(s) && FIGURE.test(s) && !/view the full release/i.test(s)).map(s => s.replace(/\s+([,.;])/g, '$1')).filter(s => !seen.has(s) && seen.add(s)).slice(0, max);
}

async function get(u) { const r = await fetch(u, { headers: UA, redirect: 'follow' }); if (!r.ok) throw new Error(u + ' -> ' + r.status); return r.text(); }

export async function scrapeGta(prev = {}) {
  const listing = await get('https://ir.take2games.com/news-releases');
  const slugs = [...new Set([...listing.matchAll(/href="\/ir\/news\/([a-z0-9-]+)"/g)].map(m => m[1]))].slice(0, 14);
  if (!slugs.length) throw new Error('no press releases found on the IR page');
  const known = new Map((prev.items || []).map(i => [i.slug, i]));
  const items = [];
  for (const slug of slugs) {
    if (known.has(slug) && known.get(slug).checked) { items.push(known.get(slug)); continue; }
    try {
      const url = 'https://www.take2games.com/ir/news/' + slug;
      const html = await get(url);
      const text = strip(html.replace(/<head[\s\S]*?<\/head>/, ''));
      const title = (/<title[^>]*>([^<]*)<\/title>/.exec(html) || [])[1]?.replace(/\s*\|\s*Take-Two.*$/, '').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").trim() || slug;
      items.push({ slug, url, title, date: parseDate(text), checked: true, sentences: gtaSentences(text) });
    } catch (e) { items.push({ slug, url: 'https://www.take2games.com/ir/news/' + slug, title: slug, date: null, checked: false, sentences: [] }); }
  }
  const withFigures = items.filter(i => i.sentences.length && i.date).sort((a, b) => b.date.localeCompare(a.date));
  const latest = withFigures[0] || prev.latest || null;

  let news = prev.news || [];
  try {
    const xml = await get('https://news.google.com/rss/search?q=' + encodeURIComponent('"GTA VI" OR "Grand Theft Auto VI" sales Take-Two when:14d') + '&hl=en-US&gl=US&ceid=US:en');
    const fresh = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => {
      const f = t => ((new RegExp('<' + t + '[^>]*>([\\s\\S]*?)</' + t + '>').exec(m[1]) || [])[1] || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim();
      const source = f('source'), title = f('title').replace(new RegExp('\\s+-\\s+' + source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), '');
      return { title, source, url: f('link'), date: new Date(f('pubDate')).toISOString().slice(0, 10) };
    }).filter(n => n.title.length < 170 && !/^(facebook|x|reddit|youtube)/i.test(n.source) && GTA.test(n.title) && /sales|sold|units|copies|billion|million|revenue|bookings|record/i.test(n.title));
    const seen = new Set();
    news = fresh.filter(n => !seen.has(n.title) && seen.add(n.title)).slice(0, 5);
  } catch (e) { /* keep previous headlines */ }

  // Running sales estimates from recent headlines (analyst estimates, not official figures):
  // the largest cumulative unit count, and separately the largest gross-revenue figure.
  let estimate = prev.estimate || null, grossEstimate = prev.grossEstimate || null;
  try {
    const qs = ['"GTA VI" million units sold', '"Grand Theft Auto VI" sales estimate billion units', 'GTA VI sales GameDiscoverCo OR Alinea OR "Sensor Tower" OR Circana million units', '"GTA VI" revenue billion estimate gross'];
    const units = [], revs = [];
    for (const q of qs) {
      let xml; for (let t = 0; t < 3 && !xml; t++) { try { xml = await get('https://news.google.com/rss/search?q=' + encodeURIComponent(q + ' when:30d') + '&hl=en-US&gl=US&ceid=US:en'); } catch (e) { await new Promise(r => setTimeout(r, 5000 * (t + 1))); } } if (!xml) continue;
      await new Promise(r => setTimeout(r, 1500));
      for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
        const f = t => ((new RegExp('<' + t + '[^>]*>([\\s\\S]*?)</' + t + '>').exec(m[1]) || [])[1] || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim();
        const raw = f('title'), source = f('source');
        const title = source && raw.endsWith(' - ' + source) ? raw.slice(0, -(source.length + 3)) : raw;
        if (!GTA.test(title) || /pre-?order|pre-?sold|pre-?release|24[- ]hours?|day[- ]one|first[- ]day|launch[- ]day|opening|debut|prediction|forecast|projected/i.test(title)) continue;
        const u = title.match(/(\d+(?:\.\d+)?)\s?(?:million|M)\b/i), usd = title.match(/\$\s?(\d+(?:\.\d+)?)\s?(?:billion|bn|B)\b/i);
        const analyst = ['GameDiscoverCo', 'Alinea', 'Sensor Tower', 'Circana', 'Luminate', 'Ampere'].find(n => title.toLowerCase().includes(n.toLowerCase())) || null;
        const mm = title.match(/(?:end of |by )(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:['’]s end)?/i), through = mm ? 'end of ' + mm[1][0].toUpperCase() + mm[1].slice(1).toLowerCase() : null;
        const trusted = analyst || /forbes|bloomberg|reuters|cnbc|variety|gamesindustry|ign|vgc|yahoo|wsj|wall street|new york times|verge|polygon|kotaku|wccftech|tweaktown|techpowerup|pc gamer|eurogamer|game file|insider gaming|hollywood reporter|axios|fortune|ap news|associated press/i.test(source);
        if (!trusted) continue;
        const base = { through, date: new Date(f('pubDate')).toISOString().slice(0, 10), source, analyst, title, url: f('link') };
        const unitsM = u ? parseFloat(u[1]) : 0, usdB = usd ? parseFloat(usd[1]) : null;
        if (unitsM > 32.6 && unitsM <= 400 && /units|copies|sold|sales/i.test(title)) units.push({ ...base, unitsM, usd: usdB });
        if (usdB && usdB > 3.85 && usdB < 100 && /revenue|gross|sales|bookings|generat|made|earn|sold/i.test(title)) revs.push({ ...base, usd: usdB });
      }
    }
    if (process.env.DBG) console.log("units", units.length, "revs", revs.length);
    units.sort((a, b) => b.unitsM - a.unitsM || b.date.localeCompare(a.date));
    revs.sort((a, b) => b.usd - a.usd || b.date.localeCompare(a.date));
    if (units[0] && (!estimate || units[0].unitsM >= estimate.unitsM)) estimate = units[0];
    if (revs[0] && (!grossEstimate || revs[0].usd >= grossEstimate.usd)) grossEstimate = revs[0];
  } catch (e) { if (process.env.DBG) console.log("est err", e.message); }

  return { asOf: new Date().toISOString(), estimate, grossEstimate, source: 'ir.take2games.com press releases + Google News RSS', latest, news,
    items: items.map(({ slug, url, title, date, checked, sentences }) => ({ slug, url, title, date, checked, sentences })) };
}

if (process.argv[1] && process.argv[1].endsWith('scrape-gta.mjs')) {
  const r = await scrapeGta();
  console.log(JSON.stringify({ latest: r.latest, news: r.news, items: r.items.map(i => [i.date, i.title, i.sentences.length]) }, null, 1));
}
