// Refreshes data.json from live sources. Run: node update.mjs  (schedule daily/weekly)
import fs from 'node:fs/promises';
const UA = { 'user-agent': 'Mozilla/5.0 (stats-updater)' };
const get = async u => { const r = await fetch(u, { headers: UA }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); };
const text = h => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&#038;|&amp;/g, '&').replace(/&#8217;/g, "'").replace(/\s+/g, ' ');
const fmt = n => n >= 1e9 ? '$' + (n / 1e9).toFixed(3) + 'B' : '$' + (n / 1e6).toFixed(1) + 'M';
const NERDY = /avatar|avengers|spider-man|star wars|jurassic|marvel|batman|dune|lord of the rings|harry potter|transformers|frozen|lion king|incredibles|toy story|wicked|minecraft|barbie|deadpool|guardians|black panther|captain|thor|iron man|joker|hail mary/i;
const NOT = /titanic|odyssey|michael|inside out|lion king|barbie|frozen/i;
const old = JSON.parse(await fs.readFile(new URL('./data.json', import.meta.url), 'utf8').catch(() => '{}'));
const data = { ...old, updated: new Date().toISOString(), errors: [] };

try { // Box Office Mojo — all-time worldwide
  const h = await get('https://www.boxofficemojo.com/chart/ww_top_lifetime_gross/');
  const rows = [...h.matchAll(/<tr>[\s\S]*?<\/tr>/g)].slice(1, 11).map(m => {
    const c = [...m[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x => x[1].replace(/<[^>]+>/g, '').trim());
    const n = s => Number(s.replace(/[^0-9]/g, ''));
    return { rank: +c[0], title: c[1], global: fmt(n(c[2])), domestic: fmt(n(c[3])), year: +c[7], nerdy: NERDY.test(c[1]) && !/^(titanic|inside out|the lion king)/i.test(c[1]) };
  });
  if (rows.length === 10) data.boxOffice = { source: 'Box Office Mojo', url: 'https://www.boxofficemojo.com/chart/ww_top_lifetime_gross/', rows };
} catch (e) { data.errors.push('boxoffice: ' + e.message); }

try { // ESA Essential Facts — newest edition that exists
  const yr = new Date().getFullYear();
  let t, used;
  for (const y of [yr + 1, yr, yr - 1]) {
    try { const u = `https://www.theesa.com/resources/essential-facts-about-the-us-video-game-industry/${y}-data/`; t = text(await get(u)); used = { y, u }; break; } catch {}
  }
  const pct = re => { const m = t.match(re); return m ? +m[1] : null; };
  const eth = {};
  for (const [k, re] of Object.entries({ White: /White\/Caucasian (\d+) %/, Hispanic: /Hispanic (\d+) %/, Black: /Black\/African American (\d+) %/, 'Asian/Pacific Isl.': /Asian and Pacific Islander (\d+) %/, 'Native American': /Native American\/Alaskan (\d+) %/ })) { const v = pct(re); if (v != null) eth[k] = v; }
  const g = { male: pct(/(\d+) % Male/), female: pct(/(\d+) % Female/) };
  const ben = { joy: pct(/Bring people joy through play (\d+) %/), mental: pct(/Provide mental stimulation (\d+) %/), stress: pct(/Provide stress relief (\d+) %/) };
  const m50 = pct(/(\d+) % of players are age 50/);
  if (g.male && Object.keys(eth).length >= 4) data.esa = { edition: used.y, url: used.u, gender: g, ethnicity: eth, benefits: ben, players50plus: m50 ?? old.esa?.players50plus };
} catch (e) { data.errors.push('esa: ' + e.message); }

try { // Weekly U.S. players: newest ESA edition that states it in page text
  for (const y of [new Date().getFullYear() + 1, new Date().getFullYear(), new Date().getFullYear() - 1]) {
    try {
      const u = `https://www.theesa.com/resources/essential-facts-about-the-us-video-game-industry/${y}-data/`;
      const m = text(await get(u)).match(/(?:More than|Over)\s+(\d+(?:\.\d+)?) million Americans play/i);
      if (m) { data.players = { edition: y, millions: +m[1], url: u }; break; }
    } catch {}
  }
} catch (e) { data.errors.push('players: ' + e.message); }

try { // Best-selling U.S. games (Circana ranking) - newest COMPLETE year, via Wikipedia wikitext
  const j = JSON.parse(await get('https://en.wikipedia.org/w/api.php?action=parse&page=List_of_best-selling_video_games_in_the_United_States_by_year&prop=wikitext&format=json&formatversion=2'));
  const w = j.parse.wikitext;
  const clean = x => x.replace(/<ref[\s\S]*?<\/ref>|<ref[^>]*\/>/g, '').replace(/\{\{[^}]*\}\}/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/''+/g, '').replace(/rowspan="\d+"\s*\|/g, '').trim();
  const secs = [...w.matchAll(/===\s*(\d{4})\s*===\n([\s\S]*?)(?=\n===|$)/g)].map(m => ({ y: +m[1], body: m[2] })).sort((a, b) => b.y - a.y);
  const done = secs.find(sc => !/as of|so far|year to date|ytd/i.test(sc.body.split('\n')[0]) && (sc.body.match(/^\|\d+\.?\s*$/gm) || []).length >= 10);
  const rows = []; const carry = {};
  for (const bl of done.body.split(/\n\|-\n/).slice(1)) {
    const c = bl.split('\n').map(l => l.replace(/^\|/, '')).filter(l => l.trim() && !l.startsWith('}') && !l.startsWith('{'));
    const rank = parseInt(c[0]); if (!rank || rank > 10) continue;
    let k = 2; const out = [];
    for (const col of [2, 3]) {
      if (carry[col] && carry[col].left > 0) { out.push(carry[col].val); carry[col].left--; continue; }
      const raw = c[k++] || ''; const rs = raw.match(/rowspan="(\d+)"/);
      const val = clean(raw);
      if (rs) carry[col] = { val, left: +rs[1] - 1 };
      out.push(val);
    }
    rows[rank - 1] = { rank, title: clean(c[1]), developer: out[0], publisher: out[1] };
  }
  if (rows.filter(Boolean).length === 10) data.topGames = { year: done.y, source: 'Circana U.S. annual ranking (via Wikipedia)', url: 'https://en.wikipedia.org/wiki/List_of_best-selling_video_games_in_the_United_States_by_year', rows };
  else data.errors.push('topGames: parsed ' + rows.filter(Boolean).length);
} catch (e) { data.errors.push('topGames: ' + e.message); }

try { // Circana "Top 10 Video Games" - monthly + year-to-date (rolling page, always the latest report)
  const url = 'https://www.circana.com/post/top-10-video-games';
  const h = await get(url);
  const dec = x => x.replace(/&#x27;|&#39;|&rsquo;|&#8217;/g, "'").replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const tables = [];
  for (const m of h.matchAll(/<table[\s\S]*?<\/table>/g)) {
    const before = h.slice(0, m.index);
    const hd = [...before.matchAll(/Top 10 Selling Video Games[^<]*/g)].pop();
    const rows = [...m[0].matchAll(/<tr[\s\S]*?<\/tr>/g)].map(r => [...r[0].matchAll(/<td[\s\S]*?<\/td>/g)].map(c => dec(c[0].replace(/<[^>]+>/g, ' '))));
    tables.push({ heading: hd ? dec(hd[0]) : '', rows });
  }
  const toList = t => t.rows.slice(1).filter(r => r.length >= 4).map(r => ({ rank: +r[0], last: r[1], title: r[2].replace(/[\^*]+$/g, '').trim(), publisher: r[3] })).filter(r => r.rank >= 1 && r.rank <= 10);
  const mt = tables.find(t => /Month Ending/i.test(t.heading)), yt = tables.find(t => /Year-to-Date/i.test(t.heading));
  const txt = text(h);
  const mon = mt && mt.heading.match(/Month Ending (\w+) (\d{4})/);
  const posted = txt.match(/Posted in:[\s\S]*?([A-Z][a-z]{2} \d{1,2}, \d{4})/);
  const sp = txt.match(/(\w+ \d{4}) Spending \(USD, Millions\) Total: \$([\d,]+) \(([+-]?\d+)% vs YA\) Content: \$([\d,]+) \(([+-]?\d+)%\) Hardware: \$([\d,]+) \(([+-]?\d+)%\) Accessories: \$([\d,]+) \(([+-]?\d+)%\)/);
  const hl = txt.match(/Accessories: \$[\d,]+ \([+-]?\d+%\) (.*?) US Video Game Sales/);
  if (mt && yt && toList(mt).length === 10 && toList(yt).length === 10) {
    data.circana = {
      source: 'Circana (Mat Piscatella) — Top 10 Video Games', url, posted: posted ? posted[1] : null,
      headline: hl ? hl[1] : null,
      month: { label: mon ? `${mon[1]} ${mon[2]}` : '', rows: toList(mt) },
      ytd: { year: +(yt.heading.match(/Year-to-Date (\d{4})/) || [])[1], rows: toList(yt) },
      spending: sp ? { period: sp[1], totalM: +sp[2].replace(/,/g, ''), totalYoY: +sp[3], contentM: +sp[4].replace(/,/g, ''), contentYoY: +sp[5], hardwareM: +sp[6].replace(/,/g, ''), hardwareYoY: +sp[7], accessoriesM: +sp[8].replace(/,/g, ''), accessoriesYoY: +sp[9] } : null,
    };
    try { // month-by-month history (the Circana page only ever shows the latest month)
      const f = JSON.parse(await fs.readFile(new URL('./facts.json', import.meta.url), 'utf8'));
      const h = { ...(f.circanaSeed || {}), ...(old.circanaHistory || {}) };
      const s = data.circana.spending;
      if (s) h[s.period] = { totalM: s.totalM, contentM: s.contentM, hardwareM: s.hardwareM, accessoriesM: s.accessoriesM };
      data.circanaHistory = h;
    } catch (e) { data.errors.push('circana history: ' + e.message); }
  } else data.errors.push('circana: could not parse tables (' + tables.length + ' found)');
} catch (e) { data.errors.push('circana: ' + e.message); }

try { // Manual Circana month (from press coverage) wins only while it is newer than what Circana's page shows
  const fm = JSON.parse(await fs.readFile(new URL('./facts.json', import.meta.url), 'utf8')).circanaManual;
  if (fm) {
    const mo = s => new Date(String(s) + ' 1').getTime();
    const cur = data.circana && data.circana.month && data.circana.month.label;
    if (!cur || mo(fm.month.label) > mo(cur)) {
      data.circana = { ...fm, manual: true };
      data.circanaHistory = { ...(data.circanaHistory || old.circanaHistory || {}), [fm.spending.period]: { totalM: fm.spending.totalM, contentM: fm.spending.contentM, hardwareM: fm.spending.hardwareM, accessoriesM: fm.spending.accessoriesM } };
    }
  }
} catch (e) { data.errors.push('circana manual: ' + e.message); }

try { // GTA VI: hand-curated facts (gta.json) + whether Circana's charts include it yet
  const g = JSON.parse(await fs.readFile(new URL('./gta.json', import.meta.url), 'utf8'));
  const find = l => l && l.rows.find(r => /grand theft auto vi|gta vi/i.test(r.title));
  g.circana = data.circana ? { month: find(data.circana.month)?.rank ?? null, ytd: find(data.circana.ytd)?.rank ?? null, monthLabel: data.circana.month.label } : null;
  data.gta = g;
} catch (e) { data.errors.push('gta: ' + e.message); }

try { // GTA VI sales watch: Take-Two press releases + headlines (public pages, no keys); keeps the last snapshot on failure
  const { scrapeGta } = await import('./scrape-gta.mjs');
  data.gta = { ...(data.gta || {}), auto: await scrapeGta(old.gta?.auto || {}) };
} catch (e) { data.errors.push('gta watch: ' + e.message); if (data.gta && old.gta?.auto) data.gta.auto = old.gta.auto; }

// Cover / poster images: resolved here (not in the browser) so page loads never hit Wikipedia's rate limit.
try {
  const imgs = Object.fromEntries(Object.entries(old.images || {}).map(([k, v]) => [k, typeof v !== 'string' ? v : /Special:FilePath/.test(v) ? v : 'https://en.wikipedia.org/wiki/Special:FilePath/' + v.replace(/\?.*$/, '').split('/').pop() + '?width=330']));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const wget = async u => { for (let i = 0; i < 4; i++) { const r = await fetch(u, { headers: { 'user-agent': 'LoveThyNerdStats/1.0 (stats page updater)', 'api-user-agent': 'LoveThyNerdStats/1.0' } }); if (r.status === 429) { await wait(1500 * (i + 1)); continue; } if (!r.ok) return null; return r.json(); } return null; };
  const thumb = async t => { const j = await wget('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(t.replace(/ /g, '_'))); return j && j.type === 'standard' && j.thumbnail && !/disambiguation/i.test(j.description || '') ? 'https://en.wikipedia.org/wiki/Special:FilePath/' + j.thumbnail.source.replace(/\?.*$/, '').split('/').pop() + '?width=330' : null; };
  const resolve = async (title, kind, year) => {
    const plain = title.replace(/:/g, ''); const cands = kind === 'film' ? [title + ' (' + year + ' film)', title + ' (film)', title, plain] : [title + ' (video game)', title, plain, plain + ' (video game)'];
    for (const c of cands) { const u = await thumb(c); await wait(150); if (u) return u; }
    const q = await wget('https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=1&srsearch=' + encodeURIComponent(title + (kind === 'film' ? ' film' : ' video game')));
    const hit = q && q.query && q.query.search && q.query.search[0]; if (hit) { const u = await thumb(hit.title); await wait(150); return u; }
    return null;
  };
  const want = [];
  const addG = r => want.push([r.title, 'game']);
  data.circana && [...data.circana.ytd.rows, ...data.circana.month.rows].forEach(addG);
  data.topGames && data.topGames.rows.forEach(addG);
  want.push(['Grand Theft Auto VI', 'game']);
  data.boxOffice && data.boxOffice.rows.forEach(r => want.push([r.title.replace(/Star Wars: Episode VII - /, 'Star Wars: '), 'film', r.year]));
  if (imgs._filmv !== 2) { want.filter(w => w[1] === 'film').forEach(w => delete imgs[w[0]]); imgs._filmv = 2; } // one-time: re-resolve film posters using the release year
  for (const [t, k, y] of want) { if (imgs[t]) continue; const u = await resolve(t, k, y); if (u) imgs[t] = u; else data.errors.push('image: ' + t); }
  data.images = imgs;
} catch (e) { data.errors.push('images: ' + e.message); }

// Twitch: first try a headless-browser scrape of twitch.tv (viewers per category); keep the last snapshot if it fails.
let twitchFresh = false;
try { const { scrapeTwitch } = await import('./scrape-twitch.mjs'); data.twitch = await scrapeTwitch({ gameName: 'Grand Theft Auto VI' }); twitchFresh = true; } catch (e) { data.errors.push('twitch scrape: ' + String(e.message).split(String.fromCharCode(10))[0]); }

// Twitch (official Helix API). Needs your own app credentials in twitch.config.json (see twitch.config.example.json).
try {
  let cfg = null; try { cfg = JSON.parse(await fs.readFile(new URL('./twitch.config.json', import.meta.url), 'utf8')); } catch {}
  if (!cfg && process.env.TWITCH_CLIENT_ID) cfg = { clientId: process.env.TWITCH_CLIENT_ID, clientSecret: process.env.TWITCH_CLIENT_SECRET, gameName: process.env.TWITCH_GAME || 'Grand Theft Auto VI' };
  if (!cfg || !cfg.clientId || !cfg.clientSecret || /YOUR_/.test(cfg.clientId)) { if (!old.twitch || !old.twitch.configured) data.twitch = { configured: false }; }
  else {
    const tr = await fetch(`https://id.twitch.tv/oauth2/token?client_id=${encodeURIComponent(cfg.clientId)}&client_secret=${encodeURIComponent(cfg.clientSecret)}&grant_type=client_credentials`, { method: 'POST' });
    if (!tr.ok) throw new Error('token ' + tr.status);
    const H = { 'Client-Id': cfg.clientId, Authorization: 'Bearer ' + (await tr.json()).access_token };
    const api = async path => { const r = await fetch('https://api.twitch.tv/helix/' + path, { headers: H }); if (!r.ok) throw new Error(path + ' ' + r.status); return r.json(); };
    const top = (await api('games/top?first=100')).data;
    const gameName = cfg.gameName || 'Grand Theft Auto VI';
    const gj = (await api('games?name=' + encodeURIComponent(gameName))).data[0];
    const count = async id => { let cursor = '', ch = 0, v = 0, pages = 0; do { const j = await api(`streams?game_id=${id}&first=100${cursor ? '&after=' + cursor : ''}`); ch += j.data.length; v += j.data.reduce((a, x) => a + x.viewer_count, 0); cursor = j.pagination && j.pagination.cursor; pages++; } while (cursor && pages < 80); return { channels: ch, viewers: v, capped: !!cursor }; };
    const art = u => (u || '').replace('{width}', '285').replace('{height}', '380');
    const five = [];
    for (const g of top.slice(0, 5)) five.push({ id: g.id, name: g.name, art: art(g.box_art_url), ...(await count(g.id)) });
    five.sort((a, b) => b.viewers - a.viewers);
    five.forEach((g, i) => g.rank = i + 1);
    let gta = null;
    if (gj) { const idx = top.findIndex(g => g.id === gj.id); gta = { id: gj.id, name: gj.name, art: art(gj.box_art_url), listRank: idx >= 0 ? idx + 1 : null, ...(await count(gj.id)) }; }
    data.twitch = { configured: true, asOf: new Date().toISOString(), top5: five, gta, source: 'Twitch Helix API' };
  }
} catch (e) { if (e.message !== '__skip__') { data.errors.push('twitch: ' + e.message); if (!(old.twitch && old.twitch.configured)) data.twitch = { configured: !!(data.twitch && data.twitch.configured), failed: true }; } }

try { // ESRB ratings: cached in esrb.json; new titles are looked up on esrb.org (best effort, retried every 14 days at most)
  let cache = {}; try { cache = JSON.parse(await fs.readFile(new URL('./esrb.json', import.meta.url), 'utf8')); } catch {}
  cache._misses = cache._misses || {};
  const titles = new Set(['Grand Theft Auto VI']);
  if (data.circana) [...data.circana.month.rows, ...data.circana.ytd.rows].forEach(r => titles.add(r.title));
  ((data.twitch && data.twitch.games) || []).forEach(g => titles.add(g.name));
  const now = Date.now(), DAY = 864e5;
  const todo = [...titles].filter(t => !cache[t] && !(cache._misses[t] && now - Date.parse(cache._misses[t]) < 14 * DAY));
  if (todo.length) {
    try {
      const { lookupEsrb } = await import('./lookup-esrb.mjs');
      const found = await lookupEsrb(todo);
      for (const t of todo) { if (found[t]) { cache[t] = found[t]; delete cache._misses[t]; } else cache._misses[t] = new Date().toISOString(); }
      await fs.writeFile(new URL('./esrb.json', import.meta.url), JSON.stringify(cache, null, 1));
    } catch (e) { data.errors.push('esrb lookup: ' + String(e.message).split(String.fromCharCode(10))[0]); }
  }
  data.esrb = Object.fromEntries([...titles].filter(t => cache[t]).map(t => [t, { rating: cache[t].rating, label: cache[t].label }]));
} catch (e) { data.errors.push('esrb: ' + e.message); }

try { // Film art for the #1 box-office film (films.json, plus optional TMDB API lookup when TMDB_API_KEY is set)
  let films = {}; try { films = JSON.parse(await fs.readFile(new URL('./films.json', import.meta.url), 'utf8')); } catch {}
  const top = data.boxOffice && data.boxOffice.rows && data.boxOffice.rows[0];
  const key = process.env.TMDB_API_KEY;
  if (top && !films[top.title] && key) {
    try {
      const q = await (await fetch('https://api.themoviedb.org/3/search/movie?api_key=' + key + '&query=' + encodeURIComponent(top.title.replace(/Star Wars: Episode VII - /, 'Star Wars: ')) + '&year=' + top.year)).json();
      const id = q.results && q.results[0] && q.results[0].id;
      if (id) {
        const im = await (await fetch('https://api.themoviedb.org/3/movie/' + id + '/images?api_key=' + key + '&include_image_language=en,null')).json();
        const logo = (im.logos || []).filter(l => l.iso_639_1 === 'en').sort((a, b) => b.vote_average - a.vote_average)[0];
        const bd = (im.backdrops || []).filter(b => b.iso_639_1 === null).sort((a, b) => b.vote_average - a.vote_average)[0];
        if (logo || bd) { films[top.title] = { tmdbId: id, logo: logo && logo.file_path.slice(1), backdrop: bd && bd.file_path.slice(1) }; await fs.writeFile(new URL('./films.json', import.meta.url), JSON.stringify(films, null, 2)); }
      }
    } catch (e) { data.errors.push('tmdb art: ' + e.message); }
  }
  data.filmArt = Object.fromEntries(Object.entries(films).filter(([k]) => k[0] !== '_'));
} catch (e) { data.errors.push('film art: ' + e.message); }

try { // Art for the #1 game of each list (games.json; missing heroes are looked up on Steam by exact title)
  let games = {}; try { games = JSON.parse(await fs.readFile(new URL('./games.json', import.meta.url), 'utf8')); } catch {}
  const tops = [data.circana && data.circana.ytd && data.circana.ytd.rows[0] && data.circana.ytd.rows[0].title,
    data.circana && data.circana.month && data.circana.month.rows[0] && data.circana.month.rows[0].title,
    data.twitch && data.twitch.games && data.twitch.games[0] && data.twitch.games[0].name].filter(Boolean);
  const nrm = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  let dirty = false;
  for (const t of [...new Set(tops)]) {
    if (games[t] && games[t].hero) continue;
    try {
      const sr = await (await fetch('https://store.steampowered.com/api/storesearch/?cc=us&l=en&term=' + encodeURIComponent(t))).json();
      const hit = (sr.items || []).find(i => nrm(i.name) === nrm(t));
      if (!hit) continue;
      const gi = await (await fetch('https://api.steampowered.com/IStoreBrowseService/GetItems/v1?input_json=' + encodeURIComponent(JSON.stringify({ ids: [{ appid: hit.id }], context: { language: 'english', country_code: 'US' }, data_request: { include_assets: true } })))).json();
      const a = gi.response && gi.response.store_items && gi.response.store_items[0] && gi.response.store_items[0].assets;
      if (a && a.library_hero) { games[t] = { ...(games[t] || {}), steamAppId: hit.id, hero: 'https://shared.akamai.steamstatic.com/store_item_assets/' + a.asset_url_format.replace('${FILENAME}', a.library_hero).replace(/\?.*$/, '') }; dirty = true; }
    } catch (e) { data.errors.push('steam art ' + t + ': ' + e.message); }
  }
  if (dirty) await fs.writeFile(new URL('./games.json', import.meta.url), JSON.stringify(games, null, 2));
  data.gameArt = Object.fromEntries(Object.entries(games).filter(([k]) => k[0] !== '_'));
} catch (e) { data.errors.push('game art: ' + e.message); }

try { data.facts = JSON.parse(await fs.readFile(new URL('./facts.json', import.meta.url), 'utf8')); } catch (e) { data.errors.push('facts: ' + e.message); }

await fs.writeFile(new URL('./data.json', import.meta.url), JSON.stringify(data, null, 2));
console.log(JSON.stringify(data, null, 1).slice(0, 1800), '\nerrors:', data.errors);
