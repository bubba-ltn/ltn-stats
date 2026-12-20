// Builds index.html from original.html by wiring the data to data.json. Run: node build.mjs
import fs from 'node:fs';
let h = fs.readFileSync(new URL('./original.html', import.meta.url), 'utf8');
const rep = (a, b) => { if (!h.includes(a)) throw new Error('missing: ' + a.slice(0, 60)); h = h.replace(a, () => b); };

// 1. Load data.json before anything renders (sync so inline scripts can use it); falls back to the original numbers.
rep('<style>', `<script>
window.LIVE = ${fs.readFileSync(new URL('./data.json', import.meta.url), 'utf8')};
try { var x = new XMLHttpRequest(); x.open('GET', 'data.json?t=' + Math.floor(Date.now()/600000), false); x.send(); if (x.status === 200) window.LIVE = JSON.parse(x.responseText); } catch (e) {}
</script>
<style>`);
rep('<title>NERD CULTURE STATS // 2024</title>', '<title>Current Video Game Stats</title>');

// 2. Box office from live data
rep("const grid = document.getElementById('movie-grid');", `const clean = t => t.replace(/Star Wars: Episode VII - /, 'Star Wars: ');
const posters = Object.fromEntries(movies.map(m => [m.title, m.tmdb]));
const directors = Object.fromEntries(movies.map(m => [m.title, m.director]));
if (LIVE.boxOffice) {
  movies.length = 0;
  LIVE.boxOffice.rows.forEach(r => movies.push({ rank: r.rank, title: clean(r.title), year: r.year, director: directors[clean(r.title)] || '', global: r.global, domestic: r.domestic, nerdy: r.nerdy, tmdb: posters[clean(r.title)] }));
}
const grid = document.getElementById('movie-grid');`);
rep('  grid.appendChild(card);', `  const img = card.querySelector('img');
  const known = (LIVE.images || {})[m.title];
  img.src = known || m.tmdb || posterFallbacks[i];
  grid.appendChild(card);`);
rep('<div class="movie-year">${m.year} · ${m.director}</div>', '<div class="movie-year">${m.year}${m.director ? " · " + m.director : ""}</div>');
rep('Source: Box Office Mojo / The Numbers, as of 2024', 'Source: <a href="https://www.boxofficemojo.com/chart/ww_top_lifetime_gross/" style="color:inherit">Box Office Mojo</a> · <span id="bo-updated">live</span>');
rep(/Note: Global gross figures[\s\S]*?qualify\./.exec(h)[0], 'Note: Global gross figures are nominal (not inflation-adjusted). Rankings refresh automatically from Box Office Mojo; the “nerdy” tag is a keyword rule (franchises rooted in comics, sci-fi, fantasy or games).');

// 3. ESA-driven sections: age/race bars, donut
rep(`{ cat: 'Asian/Pacific Isl.', val: 4 }, { cat: 'Native American', val: 3 }
  ].forEach`, `{ cat: 'Asian/Pacific Isl.', val: 4 }, { cat: 'Native American', val: 3 }
  ].map(b => (LIVE.esa && LIVE.esa.ethnicity[b.cat] != null) ? { cat: b.cat, val: LIVE.esa.ethnicity[b.cat] } : b).forEach`);
rep(`{ cat: 'Ages 50+', val: 29 },`, `{ cat: 'Ages 50+', val: (LIVE.esa && LIVE.esa.players50plus) || 29 },`);
rep(`        document.getElementById('arc-male').style.strokeDasharray   = '133.2 251.3';
        document.getElementById('arc-female').style.strokeDasharray = '115.6 251.3';
        document.getElementById('arc-nb').style.strokeDasharray     = '2.5 251.3';`, `        const gm = LIVE.esa ? LIVE.esa.gender.male : 53, gf = LIVE.esa ? LIVE.esa.gender.female : 46, C = 251.3;
        const am = C * gm / 100, af = C * gf / 100, an = Math.max(C - am - af, 0);
        document.getElementById('arc-female').setAttribute('stroke-dashoffset', -am);
        document.getElementById('arc-nb').setAttribute('stroke-dashoffset', -(am + af));
        document.getElementById('arc-male').style.strokeDasharray   = am + ' ' + C;
        document.getElementById('arc-female').style.strokeDasharray = af + ' ' + C;
        document.getElementById('arc-nb').style.strokeDasharray     = an + ' ' + C;
        document.querySelectorAll('.legend-val').forEach((el, i) => el.textContent = [gm, gf, Math.round(an / C * 100)][i] + '%');
        document.querySelector('.donut-svg text').textContent = gm + '%';`);

// 4. Runtime hydration of static text + freshness footer
rep('</body>', `<script>
(function () {
  var L = window.LIVE, e = L.esa;
  if (e && e.benefits) {
    var c = document.querySelectorAll('.sentiment-card .sentiment-pct');
    if (e.benefits.joy) c[0].textContent = e.benefits.joy + '%';
    if (e.benefits.mental) c[1].textContent = e.benefits.mental + '%';
    if (e.benefits.stress) c[2].textContent = e.benefits.stress + '%';
  }
  var P = L.players, yr = e ? e.edition : null;
  if (P) {
    var pct = Math.round(P.millions / 335 * 100);
    var c0 = document.querySelector('.counter[data-target="190.6"]'); if (c0) c0.dataset.target = P.millions;
    var hs = document.querySelector('.hero-sub'); if (hs) hs.textContent = hs.textContent.replace('190.6 million', P.millions + ' million');
    var fn = document.querySelector('.faith-num.gamers'); if (fn) fn.textContent = P.millions + ' Million';
    var fl = fn && fn.nextElementSibling; if (fl) fl.textContent = 'U.S. video game players (' + P.edition + ', ESA)';
    var fb = document.querySelector('.faith-bar-fill.gamers'); if (fb) fb.dataset.width = pct;
    var fs = fn && fn.parentNode.querySelector('.faith-bar-subtext'); if (fs) fs.textContent = pct + '% of U.S. population (335M)';
    var ch = document.querySelector('.counter[data-target="' + P.millions + '"]'); if (ch) ch.closest('.stat-card').querySelector('.desc').textContent = 'Americans who play video games at least one hour per week in the U.S. (ESA ' + P.edition + ').';
  }
  if (yr) {
    var logo = document.querySelector('.nav-logo'); if (logo) logo.lastChild.textContent = ' Current Video Game Stats ';
    var fl2 = document.querySelector('.footer-logo'); if (fl2) fl2.textContent = 'Current Video Game Stats';
    var fnote = document.querySelector('.footer-note'); if (fnote) fnote.innerHTML = "Demographic and sentiment data: ESA's Essential Facts About the U.S. Video Game Industry (" + yr + "). Box office: Box Office Mojo (live). Platform, industry, game-sales and economic figures are from the dated reports cited in each section. theesa.com";
    var ts = document.querySelector('.hero-tag'); if (ts) ts.textContent = 'Stats to back up the stories · data through ' + yr;
    document.title = 'Current Video Game Stats';
  }
  var tag = document.createElement('p');
  tag.style.cssText = 'text-align:center;font-size:.65rem;color:#888;padding:1rem;letter-spacing:.05em';
  tag.innerHTML = 'Live data refreshed ' + (L.updated ? new Date(L.updated).toLocaleString() : 'n/a') + (e ? ' · ESA Essential Facts ' + e.edition + ' (<a style="color:inherit" href="' + e.url + '">source</a>)' : '');
  document.body.appendChild(tag);
  var bu = document.getElementById('bo-updated'); if (bu && L.updated) bu.textContent = 'refreshed ' + new Date(L.updated).toLocaleDateString();
})();
</script>
</body>`);

// 5. Best-selling games: Circana year-to-date (replaces annual list) + Circana monthly list
rep('  topGames.forEach((g, i) => {', '  const renderGames = (list, gameGrid) => list.forEach((g, i) => {');
rep('<span class="game-card-gross-label">Global</span>', '<span class="game-card-gross-label">${g.l1 || "Global"}</span>');
rep('<span class="game-card-gross-label">U.S. Sales</span>', '<span class="game-card-gross-label">${g.l2 || "U.S. Sales"}</span>');
rep('    gameGrid.appendChild(card);\n  });', `    if (g.live) { const im = card.querySelector('img'); const u = (LIVE.images || {})[g.title]; if (u) im.src = u; else im.removeAttribute('src'); }
    gameGrid.appendChild(card);
  });
  (function () {
    const C = LIVE.circana, T = LIVE.topGames;
    const trend = r => { const last = parseInt(r.last, 10); if (r.last === 'NEW' || isNaN(last)) return '<span title="New entry" style="color:var(--cyan);font-size:.75em;letter-spacing:.08em">NEW</span>'; if (last > r.rank) return '<span title="Up from #' + last + '" style="color:#22c55e">&#9650;</span>'; if (last < r.rank) return '<span title="Down from #' + last + '" style="color:#ef4444">&#9660;</span>'; return '<span title="No change" style="color:#facc15">&#61;</span>'; };
    const toCards = (rows, label) => rows.map(r => ({ rank: r.rank, title: r.title, year: label, studio: r.publisher, genre: 'U.S. Best-Seller', l1: 'Rank', globalSales: trend(r) + ' #' + r.rank, l2: 'Last Month', usSales: r.last === 'NEW' ? 'NEW' : (r.last ? '#' + r.last : '-'), covers: [''], live: true }));
    const setText = (sel, re, html) => document.querySelectorAll(sel).forEach(el => { if (re.test(el.textContent)) el.innerHTML = html; });
    if (C) {
      const y = C.ytd.year, ml = C.month.label;
      topGames.length = 0; toCards(C.ytd.rows, 'YTD ' + y).forEach(g => topGames.push(g));
      setText('.section-label', /Top 10 Best-Selling Games/i, '// Top 10 Best-Selling Games of ' + y + ' · Year to Date');
      document.getElementById('game-source').innerHTML = 'Source: <a href="' + C.url + '" style="color:inherit">Circana — Top 10 Video Games</a> · Retail + digital, U.S. · year-to-date through ' + ml + ' (posted ' + C.posted + ')' + (C.manual ? ' · ' + C.note : '');
      document.getElementById('monthly-label').textContent = '// Top 10 Best-Selling Games · ' + ml;
      document.getElementById('monthly-source').innerHTML = 'Source: <a href="' + C.url + '" style="color:inherit">Circana — Top 10 Video Games</a> · Retail + digital, U.S. · month ending ' + ml;
      if (C.spending) {
        const sp = C.spending, H = LIVE.circanaHistory || {};
        const prevKey = (function () { const d = new Date(sp.period + ' 1'); d.setMonth(d.getMonth() - 1); return d.toLocaleString('en-US', { month: 'long', year: 'numeric' }); })();
        const pv = H[prevKey];
        const money = m => '$' + (m >= 1000 ? (m / 1000).toFixed(2) + 'B' : m + 'M');
        const chg = (cur, prev) => { if (!prev) return null; const c = Math.round((cur - prev) / prev * 100); return '<span style="font-size:.7em;color:' + (c >= 0 ? 'var(--cyan)' : '#ff6b81') + '">' + (c > 0 ? '+' : '') + c + '%</span>'; };
        const yoy = c => '<span style="font-size:.7em;color:' + (c >= 0 ? 'var(--cyan)' : '#ff6b81') + '">' + (c > 0 ? '+' : '') + c + '%</span>';
        const cells = [['Total spend', sp.totalM, 'totalM', sp.totalYoY], ['Content', sp.contentM, 'contentM', sp.contentYoY], ['Hardware', sp.hardwareM, 'hardwareM', sp.hardwareYoY], ['Accessories', sp.accessoriesM, 'accessoriesM', sp.accessoriesYoY]];
        document.getElementById('monthly-spend').innerHTML = cells.map(x => {
          const mom = pv ? chg(x[1], pv[x[2]]) : null;
          return '<div class="sentiment-card visible" style="min-width:0"><div class="sentiment-pct" style="font-size:1.6rem">' + money(x[1]) + ' ' + (mom || yoy(x[3])) + '</div><div class="sentiment-label">' + x[0] + ' · ' + sp.period + ' ' + (mom ? 'vs ' + prevKey : 'vs year ago') + '</div></div>';
        }).join('');
        if (pv) { const n = document.createElement('p'); n.style.cssText = 'font-size:.6rem;color:#555;line-height:1.8;letter-spacing:.05em;margin-top:.6rem'; n.textContent = 'Month-over-month change vs ' + prevKey + (H[prevKey] && (LIVE.facts && LIVE.facts.circanaSeed && LIVE.facts.circanaSeed[prevKey]) ? ' (prior-month accessories is derived: total − content − hardware).' : '.'); document.getElementById('monthly-spend').after(n); }
      }
      window.__monthlyCards = toCards(C.month.rows, ml);
    } else if (T) {
      topGames.length = 0; T.rows.forEach(r => topGames.push({ rank: r.rank, title: r.title, year: T.year, studio: r.developer, genre: 'U.S. Top 10', l1: 'Publisher', globalSales: r.publisher, l2: 'U.S. Rank', usSales: '#' + r.rank + ' of ' + T.year, covers: [''], live: true }));
      setText('.section-label', /Top 10 Best-Selling Games/i, '// Top 10 Best-Selling Games of ' + T.year);
      document.getElementById('game-source').innerHTML = 'Source: <a href="' + T.url + '" style="color:inherit">' + T.source + '</a> · ' + T.year;
    }
  })();
  var __ffy = (LIVE.circana && LIVE.circana.ytd && LIVE.circana.ytd.year) || '', __ffm = (LIVE.circana && LIVE.circana.month && LIVE.circana.month.label) || '';
  if (LIVE.circana && window.gameFeature) {
    document.getElementById('game-feature').innerHTML = window.gameFeature(topGames[0], '#1 · BEST-SELLING GAME OF ' + __ffy + (/^december\b/i.test(__ffm) ? '' : ' SO FAR'));
    renderGames(topGames.slice(1), document.getElementById('game-grid'));
    if (window.__monthlyCards) {
      document.getElementById('monthly-feature').innerHTML = window.gameFeature(window.__monthlyCards[0], '#1 · BEST-SELLING GAME OF ' + __ffm.toUpperCase());
      renderGames(window.__monthlyCards.slice(1), document.getElementById('monthly-grid'));
    }
  } else {
    renderGames(topGames, document.getElementById('game-grid'));
    if (window.__monthlyCards) renderGames(window.__monthlyCards, document.getElementById('monthly-grid'));
  }`);
rep('<div class="game-grid" id="game-grid"></div>', '<div id="game-feature"></div><div class="game-grid" id="game-grid"></div>@@GS@@');
h = h.replace(/@@GS@@\s*<p style="margin-top:1rem;font-size:0\.6rem;color:#555;line-height:1\.8;letter-spacing:0\.05em;">Source: NPD Group[\s\S]*?<\/p>/, `
      <p id="game-source" style="margin-top:1rem;font-size:0.6rem;color:#555;line-height:1.8;letter-spacing:0.05em;"></p>
      <div style="margin-top:4rem;">
        <p class="section-label sub" id="monthly-label">// Top 10 Best-Selling Games · Month</p>
        <div id="monthly-feature"></div><div class="game-grid" id="monthly-grid"></div>
        <style>#monthly-spend{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;margin:2rem 0 0}@media(max-width:700px){#monthly-spend{grid-template-columns:repeat(2,minmax(0,1fr))}}</style>
        <div id="monthly-spend"></div>
        <p id="monthly-source" style="margin-top:1rem;font-size:0.6rem;color:#555;line-height:1.8;letter-spacing:0.05em;"></p>
      </div>`);
if (h.includes('@@GS@@')) throw new Error('source paragraph not replaced');

// 6. GTA VI section (rendered from data.json -> gta), nav links, footer "Powered by"
const logoSvg = /<svg style="height:24px[\s\S]*?<\/svg>/.exec(h)[0];
rep('<section id="sentiment">', `<section id="gta6" style="background:linear-gradient(160deg,#1f1030 0%,#16213e 100%);border-top:1px solid var(--muted);">
  <div class="section-inner" id="gta6-root"></div>
</section>

<section id="sentiment">`);
h = h.replace('<li><a href="#sentiment">Sentiment</a></li>', '<li><a href="#gta6">GTA VI</a></li>\n    <li><a href="#sentiment">Sentiment</a></li>');
h = h.replace('<li><a href="#sentiment" class="nav-close-link">Sentiment</a></li>', '<li><a href="#gta6" class="nav-close-link">GTA VI</a></li>\n  <li><a href="#sentiment" class="nav-close-link">Sentiment</a></li>');
rep('<style>', `<style>
  .g6-track{margin:2rem 0;background:var(--card);border:1px solid var(--muted);padding:1.6rem 1.6rem 1.2rem;position:relative;overflow:hidden}
  .g6-track:before{content:'';position:absolute;inset:0 0 auto 0;height:3px;background:var(--grad)}
  .g6-thead{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.4rem;margin-bottom:1.2rem;text-align:center}
  .g6-big{font-family:'Rajdhani',sans-serif;font-weight:700;font-size:clamp(2.4rem,6vw,3.4rem);line-height:.95;background:var(--grad);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
  .g6-bigl{font-size:.68rem;letter-spacing:.14em;text-transform:uppercase;color:var(--sub);margin-top:.5rem;line-height:1.5}
  .g6-bigl b{color:var(--cyan);font-weight:600}
  .g6-svg{width:100%;height:auto;display:block;margin:.4rem auto 0;max-height:260px}
  .g6-leg{display:flex;flex-wrap:wrap;gap:1.2rem;justify-content:center;font-size:.62rem;letter-spacing:.12em;text-transform:uppercase;color:var(--sub);margin:.4rem 0 1rem}
  .g6-leg i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:.45rem;vertical-align:-1px}
  .g6-ms{border-top:1px solid var(--muted)}
  .g6-msr{display:grid;grid-template-columns:5.2rem minmax(0,1.4fr) 9.5rem minmax(0,1.1fr);gap:.8rem;align-items:center;padding:.7rem 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:.78rem}
  .g6-msr .d{color:var(--sub);font-size:.68rem;letter-spacing:.1em;text-transform:uppercase}
  .g6-msr .l{font-weight:600;color:#fff}.g6-msr .l small{display:block;font-weight:400;color:var(--sub);font-size:.68rem;margin-top:.15rem;line-height:1.4}
  .g6-msr .nn{display:flex;justify-content:flex-end;gap:1.1rem}
  .g6-msr .n{font-family:'Rajdhani',sans-serif;font-weight:700;font-size:1.15rem;color:var(--cyan);text-align:right;min-width:3.6rem}
  .g6-msr .s{text-align:right;font-size:.66rem;letter-spacing:.06em;color:var(--sub)}
  .g6-msr .s a{color:inherit;text-decoration:underline}
  .g6-tag{display:inline-block;font-size:.55rem;letter-spacing:.14em;text-transform:uppercase;padding:.12rem .4rem;border:1px solid;margin-bottom:.2rem}
  .g6-tag.o{color:var(--cyan);border-color:var(--cyan)}.g6-tag.e{color:var(--magenta);border-color:var(--magenta)}
  .g6-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:1rem;margin:2rem 0}
  .section-label.sub{margin-top:4.5rem}
  .section-label+*:not(.tw-about){margin-top:0!important}
  .mk-sub{font-family:Rajdhani,sans-serif;font-weight:700;font-size:1.5rem;letter-spacing:.04em;margin:1.8rem 0 .4rem;background:var(--grad);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;display:inline-block}
  .mk-lead{font-size:.78rem;line-height:1.7;color:var(--sub);margin:0 0 1rem;max-width:none}
  .mk-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:1rem;margin:0 0 1rem}
  @media(min-width:1025px){.mk-grid.m3{grid-template-columns:repeat(3,minmax(0,1fr))}.mk-grid.m4{grid-template-columns:repeat(4,minmax(0,1fr))}}
  @media(max-width:700px){.mk-grid{grid-template-columns:minmax(0,1fr)}.mk-card,.mk-sub,.mk-lead,.mk-unk,.mk-foot{text-align:center}.mk-tag{align-self:center}}
  .mk-card{display:flex;flex-direction:column;background:var(--card);border:1px solid var(--muted);padding:1.1rem 1.2rem;color:inherit;text-decoration:none;position:relative;overflow:hidden;transition:border-color .15s,transform .15s}
  .mk-img{margin:-1.1rem -1.2rem .9rem;aspect-ratio:16/9;overflow:hidden;background:#120d22}.mk-img{display:flex}.mk-img img{flex:1 1 0;min-width:0;width:100%;height:100%;object-fit:cover;display:block}
  .hv-hero{position:relative;background-size:cover;background-position:center;border:1px solid var(--magenta);padding:2.4rem 2.2rem;margin:0 0 1rem;box-shadow:0 0 0 1px var(--magenta)}
  .hv-kick{font-size:.65rem;letter-spacing:.2em;text-transform:uppercase;color:var(--cyan);margin-bottom:.4rem}
  .hv-title{font-family:Rajdhani,sans-serif;font-weight:700;font-size:clamp(2.2rem,6vw,4.2rem);line-height:1;margin:0 0 .8rem;color:#ffd1ef;text-shadow:0 0 22px rgba(255,79,200,.65)}
  .hv-lead{font-size:.82rem;line-height:1.75;color:#f3e8ff;margin:0 0 1.4rem;max-width:62ch}
  .hv-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem}
  .hv-tiles>div{background:rgba(18,10,36,.72);border:1px solid var(--muted);padding:.8rem 1rem}
  .hv-tiles b{display:block;font-family:Rajdhani,sans-serif;font-size:1.7rem;line-height:1;background:var(--grad);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
  .hv-tiles span{display:block;font-size:.58rem;letter-spacing:.12em;text-transform:uppercase;color:var(--sub);margin-top:.4rem}
  @media(max-width:900px){.hv-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media(max-width:700px){.hv-hero{padding:1.6rem 1.2rem;text-align:center}.hv-lead{max-width:none}}
  .mk-card:before{content:'';position:absolute;left:0;top:0;right:0;height:2px;background:var(--grad)}
  .mk-card:hover{border-color:var(--magenta);transform:translateY(-2px)}
  .mk-tag{align-self:flex-start;font-size:.55rem;letter-spacing:.14em;text-transform:uppercase;color:var(--cyan);border:1px solid var(--cyan);padding:.12rem .4rem;margin-bottom:.6rem}
  .mk-card h4{font-family:Rajdhani,sans-serif;font-weight:700;font-size:1.15rem;line-height:1.2;margin:0 0 .5rem}
  .mk-card p{font-size:.72rem;line-height:1.65;color:var(--sub);margin:0 0 .8rem;flex:1}
  .mk-meta{font-size:.6rem;letter-spacing:.1em;text-transform:uppercase;color:var(--sub);opacity:.8}
  .mk-unk{font-size:.7rem;letter-spacing:.1em;text-transform:uppercase;color:var(--magenta);border:1px dashed var(--magenta);padding:.6rem .8rem;margin:.9rem 0}
  .mk-foot{font-size:.62rem;line-height:1.7;color:var(--sub);margin:0 0 1.5rem}.mk-foot a{color:inherit}

  .g6-card{background:var(--card);border:1px solid var(--muted);padding:1.4rem}
  .g6-num{font-family:'Rajdhani',sans-serif;font-weight:700;font-size:clamp(2rem,5vw,3.2rem);line-height:1;background:var(--grad);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
  .g6-lbl{font-size:.7rem;letter-spacing:.12em;text-transform:uppercase;color:var(--sub);margin-top:.6rem}
  .g6-story{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:2.4rem;margin:2.4rem 0}
  .g6-story h3{font-family:'Rajdhani',sans-serif;font-size:1.3rem;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan);margin:0 0 1.2rem}
  .g6-tl{position:relative;padding-left:1.8rem}
  .g6-tl:before{content:'';position:absolute;left:5px;top:.5rem;bottom:.5rem;width:2px;background:linear-gradient(var(--cyan),var(--magenta))}
  .g6-ti{position:relative;margin:0 0 1.3rem}
  .g6-ti:before{content:'';position:absolute;left:-1.8rem;top:.3rem;width:12px;height:12px;border-radius:50%;background:var(--bg,#0d0b1f);border:2px solid var(--cyan);box-sizing:border-box}
  .g6-ti.hi:before{background:var(--magenta);border-color:var(--magenta);box-shadow:0 0 12px var(--magenta)}
  .g6-ti .dt{font-family:'Rajdhani',sans-serif;font-weight:700;font-size:.8rem;letter-spacing:.16em;text-transform:uppercase;color:var(--cyan)}
  .g6-ti .tt{font-weight:600;color:#fff;font-size:.95rem;margin:.1rem 0 .2rem}
  .g6-ti .tx{font-size:.8rem;line-height:1.6;color:var(--sub)}
  .g6-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.9rem}
  .g6-fact{background:var(--card);border:1px solid var(--muted);padding:1.1rem 1.2rem;position:relative;overflow:hidden}
  .g6-fact:before{content:'';position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--grad)}
  .g6-fact .fb{font-family:'Rajdhani',sans-serif;font-weight:700;font-size:clamp(1.7rem,3vw,2.3rem);line-height:1;background:var(--grad);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
  .g6-fact .fl{font-size:.62rem;letter-spacing:.14em;text-transform:uppercase;color:var(--cyan);margin:.45rem 0 .4rem}
  .g6-fact .ft{font-size:.74rem;line-height:1.55;color:#cfc8ea}
  .g6-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:2rem;margin:2rem 0}
  .g6-cols h3{font-family:'Rajdhani',sans-serif;font-size:1.3rem;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan);margin-bottom:1rem}
  .g6-cols li{font-size:.85rem;line-height:1.7;color:#ddd;margin:0 0 .7rem 1.1rem}
  .g6-head{display:flex;gap:2rem;align-items:center;flex-wrap:wrap}
  .g6-titlerow{display:flex;align-items:center;gap:1.6rem;flex-wrap:wrap}
  .g6-hmain{flex:1 1 320px;min-width:0}
  .g6-esrb-col{margin-left:auto;display:flex;flex-direction:column;align-items:stretch;gap:.7rem;flex-shrink:0}
  .g6-esrb-col .g6-btn{margin-top:0;width:100%;text-align:center}
  @media(max-width:900px){.g6-esrb-col{margin-left:0;flex-basis:100%;align-items:flex-start}.g6-esrb-col .g6-btn{width:auto}}
  .esrb{display:inline-flex;align-items:stretch;gap:6px;flex-shrink:0;line-height:1;font-family:'Inter',Arial,sans-serif}
  .esrb-icon{display:block;height:107px;width:auto;flex-shrink:0}
  .esrb-d{background:#fff;color:#000;border:3px solid #000;box-shadow:0 0 0 1px rgba(255,255,255,.3);padding:.3rem .65rem;font-weight:800;font-size:8.5px;line-height:1.24;text-transform:uppercase;display:flex;flex-direction:column;justify-content:center;min-width:132px}
  .esrb-i{display:block;margin-top:.24rem;padding-top:.22rem;border-top:2px solid #000}
  .g6-btn{margin-top:1rem;background:transparent;border:1px solid var(--cyan);color:var(--cyan);font:700 .72rem 'Inter',sans-serif;letter-spacing:.14em;text-transform:uppercase;padding:.7rem 1.1rem;cursor:pointer;transition:background .2s,color .2s}
  .g6-btn:hover,.g6-btn:focus-visible{background:var(--cyan);color:#0b0b1a;outline:none}
  .g6-modal{position:fixed;inset:0;z-index:5000;display:flex;align-items:center;justify-content:center;padding:1.2rem;background:rgba(5,5,15,0);-webkit-backdrop-filter:blur(0px);backdrop-filter:blur(0px);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .38s ease,background-color .38s ease,-webkit-backdrop-filter .38s ease,backdrop-filter .38s ease,visibility 0s linear .38s}
  .g6-modal.open{background:rgba(5,5,15,.45);-webkit-backdrop-filter:blur(30px);backdrop-filter:blur(30px);opacity:1;visibility:visible;pointer-events:auto;transition-delay:0s}
  .g6-modal-card{position:relative;background:var(--card);border:1px solid var(--magenta);max-width:780px;width:100%;max-height:88vh;overflow:auto;padding:1.8rem 1.8rem 1.4rem;transform:translateY(26px) scale(.94);opacity:0;transition:transform .42s cubic-bezier(.2,.8,.2,1),opacity .32s ease;box-shadow:0 20px 80px rgba(0,0,0,.55)}
  .g6-modal.open .g6-modal-card{transform:none;opacity:1}
  @media(prefers-reduced-motion:reduce){.g6-modal,.g6-modal-card{transition-duration:.01ms!important}}
  .g6-modal-card h3{font-family:'Rajdhani',sans-serif;font-size:1.5rem;letter-spacing:.08em;text-transform:uppercase;margin:0 2.2rem 1rem 0}
  .g6-modal-card p{font-size:.86rem;line-height:1.75;color:#ddd;margin:1rem 0 0}
  .g6-x{position:absolute;top:.7rem;right:.8rem;background:none;border:0;color:var(--sub);font-size:1.8rem;line-height:1;cursor:pointer;padding:.2rem .5rem}
  .g6-x:hover,.g6-x:focus-visible{color:#fff;outline:none}
  .g6-cover{width:150px;aspect-ratio:3/4;object-fit:cover;border:1px solid var(--muted);background:var(--card)}
  .g6-bar{margin:.8rem 0}.g6-bar .m{display:flex;justify-content:space-between;font-size:.75rem;margin-bottom:.3rem}
  .g6-bar .t{height:12px;background:rgba(255,255,255,.07)}.g6-bar .f{height:100%;background:var(--grad)}
  .g6-note{font-size:.68rem;color:var(--sub);line-height:1.7;border-left:2px solid var(--magenta);padding-left:1rem;margin:1.5rem 0}
  /* dark glow so the gradient headline stands out against the photo (drop-shadow works with gradient-clipped text; text-shadow would show through it) */
  .img-divider-text{filter:drop-shadow(0 0 12px rgba(5,5,15,.95)) drop-shadow(0 0 30px rgba(5,5,15,.85)) drop-shadow(0 4px 8px rgba(0,0,0,.6))}
  .img-divider-sub{max-width:none!important;width:100%;padding:0 1.5rem;box-sizing:border-box}
  .movie-info .movie-gross-row,.game-card-info .game-card-gross-row{margin-top:auto!important}
  .movie-info,.game-card-info{min-height:0}
  .powered{display:flex;justify-content:center;align-items:center;gap:.8rem;padding:2.5rem 1rem 1.5rem;font-family:'Rajdhani',sans-serif;font-weight:700;letter-spacing:.25em;font-size:.95rem;color:#fff;text-transform:uppercase;border-top:1px solid var(--muted)}
`);
rep('</footer>', `</footer>
<div class="powered-bar"><a class="powered" href="https://www.lovethynerd.com" target="_blank" rel="noopener" aria-label="Powered by Love Thy Nerd (lovethynerd.com)"><span>Powered by</span>${logoSvg.replace('height:24px', 'height:34px')}<span>Love Thy Nerd</span></a></div>`);
rep('</body>', `<script>
(function () {
  function ext(root) {
    (root || document).querySelectorAll('a[href]').forEach(function (a) {
      var h = a.getAttribute('href') || '';
      if (!/^https?:\\/\\//i.test(h)) return;
      try { if (new URL(h).origin === location.origin) return; } catch (e) { return; }
      a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener noreferrer');
    });
  }
  ext(); new MutationObserver(function () { ext(); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href]'); if (a) ext(a.parentNode || document); }, true);
})();
</script><script>
(function () {
  var g = (window.LIVE || {}).gta, root = document.getElementById('gta6-root');
  if (!g || !root) { var s = document.getElementById('gta6'); if (s) s.style.display = 'none'; return; }
  var BO = ((window.LIVE.boxOffice || {}).rows || [])[0];
  var boVal = BO ? parseFloat(BO.global.replace(/[^0-9.]/g, '')) : null;
  var bars = [{ l: 'GTA VI — day one (company est.)', v: g.official.dayOneRetailUSD, hi: true }];
  if (BO) bars.push({ l: BO.title + ' — entire box office run', v: boVal });
  g.comparisons.forEach(function (c) { bars.push({ l: c.label, v: c.usd }); });
  var max = Math.max.apply(null, bars.map(function (b) { return b.v; }));
  var cir = g.circana, cirTxt = cir && (cir.ytd || cir.month) ? 'In Circana charts: ' + (cir.month ? 'month #' + cir.month : '') + (cir.ytd ? ' · YTD #' + cir.ytd : '') : 'Not yet in Circana top 10 (latest report covers ' + (cir ? cir.monthLabel : 'n/a') + ', before the Nov 19 launch).';
  function twitchHtml() {
    var T = window.LIVE.twitch, fmt = function (n) { return n.toLocaleString('en-US'); };
    var hd = '<p class="section-label sub">// On Twitch right now · game categories</p>';
    hd += '<p class="tw-about" style="color:var(--sub);font-size:.8rem;line-height:1.7;max-width:none;margin:-2rem 0 1.5rem">Twitch is the world’s leading live-streaming platform, where creators broadcast games and chat with viewers in real time. It averaged about 2.07 million concurrent viewers in Q2 2026 (<a href="https://streamlabs.com/content-hub/post/streamlabs-and-hatchet-q2-2026-live-streaming-report" style="color:inherit">Streamlabs &amp; Hatchet</a>).</p>';
    if (!T || !T.configured) return hd + '<div class="g6-note">Twitch live data is not connected yet.</div>';
    var games = T.games || T.top5;
    if (T.failed || !games || !games.length) return hd + '<div class="g6-note">Twitch data could not be refreshed on the last update.</div>';
    var art = function (g) { return g.art ? '<img src="' + g.art + '" alt="' + g.name + ' box art" referrerpolicy="no-referrer">' : ''; };
    var first = games[0], isGta = /grand theft auto vi/i.test(first.name);
    var promo = isGta ? 'assets/gta6-vice-city.jpg?v=' + (window.BUILD_V || '') : (first.art || '');
    var out = hd + '<style>' +
      '.tw-feature{position:relative;overflow:hidden;background:var(--card);border:1px solid var(--muted);min-height:280px;display:flex;align-items:center;padding:2.2rem}' +
      '.tw-feature.tw-gta{border-color:var(--magenta);box-shadow:0 0 0 1px var(--magenta)}' +
      '.tw-bg{position:absolute;inset:0;background-size:cover;background-position:center right;-webkit-mask-image:linear-gradient(to right,transparent 33.33%,#000 78%);mask-image:linear-gradient(to right,transparent 33.33%,#000 78%)}' +
      '.tw-fbody{position:relative;z-index:1}' +
      '.tw-frank{font-family:Rajdhani,sans-serif;font-weight:700;font-size:1.1rem;color:var(--sub);letter-spacing:.12em}' +
      '.tw-fname{font-family:Rajdhani,sans-serif;font-weight:700;font-size:clamp(1.8rem,4vw,3rem);line-height:1.05;margin:.3rem 0 .8rem;text-shadow:0 2px 12px rgba(0,0,0,.6)}' +
      '.tw-fnum{font-family:Rajdhani,sans-serif;font-weight:700;font-size:clamp(2.4rem,6vw,4.2rem);line-height:1;color:var(--cyan);text-shadow:0 2px 12px rgba(0,0,0,.6)}' +
      '.tw-flbl{font-size:.65rem;letter-spacing:.14em;text-transform:uppercase;color:var(--sub)}' +
      '.tw-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;background:var(--muted);border:1px solid var(--muted);margin-top:1rem}' +
      '@media(max-width:700px){.tw-feature{flex-direction:column;align-items:stretch;padding:0;min-height:0}.tw-bg{position:static;height:190px;-webkit-mask-image:none;mask-image:none}.tw-fbody{padding:1.2rem 1.4rem 1.6rem}.tw-row{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
      '</style>';
    var A0 = (window.LIVE.gameArt || {})[first.name] || {}, vq = function (p) { return /^https?:/.test(p) ? p : p + '?v=' + (window.BUILD_V || ''); };
    out += window.featureCard({ label: '#1 GAME CATEGORY', twitchLogo: true, title: first.name, logo: A0.logo ? vq(A0.logo) : '', logoMax: A0.logoMax, bgPos: A0.heroPos, bgLeft: A0.heroLeft, bg: A0.hero ? vq(A0.hero) : (first.art || ''), bgPoster: !A0.hero, accent: isGta, esrbTitle: first.name,
      stats: [{ v: fmt(first.viewers), l: 'Viewers right now' }].concat(T.gta && T.gta.name === first.name && T.gta.overallRank ? [{ v: '#' + T.gta.overallRank, l: 'Of all categories' }] : []) });
    out += '<div class="tw-row">' + games.slice(1, 10).map(function (g, k) {
      return '<div class="game-card visible"><span class="game-card-rank">#' + (k + 2) + '</span><div class="game-cover">' + art(g) + (window.esrbCorner ? window.esrbCorner(g.name) : '') + '</div><div class="game-card-info"><div class="game-card-title">' + g.name + '</div><div class="game-card-gross-row"><div class="game-card-gross-item"><span class="game-card-gross-label">Viewers</span><span class="game-card-gross-val">' + fmt(g.viewers) + '</span></div></div></div></div>';
    }).join('') + '</div>';
    if (T.gta) {
      var o = T.gta.overallRank, gr = T.gta.gameRank, ahead = (T.nonGameAhead || []).filter(Boolean);
      out += '<p style="font-size:.85rem;color:#ddd;margin-top:1.1rem;line-height:1.7"><strong style="color:var(--cyan)">' + T.gta.name + '</strong> has <strong>' + fmt(T.gta.viewers) + '</strong> viewers: ' +
        (o ? '<strong>#' + o + ' of all categories</strong> on Twitch' + (ahead.length ? ' (behind ' + ahead.join(', ') + ')' : '') : 'outside the categories captured') +
        (gr ? ' and <strong>#' + gr + ' among game categories</strong>.' : '.') + '</p>';
    } else out += '<p style="font-size:.85rem;color:#ddd;margin-top:1.1rem">Twitch has no category for this game yet.</p>';
    return out + '<p style="font-size:.6rem;color:#555;margin-top:.8rem">Source: ' + (T.source || 'Twitch') + ' · snapshot ' + new Date(T.asOf).toLocaleString() + ' · viewers per category (Twitch\\\'s public pages do not list channel counts); ranks are among the top categories captured · refreshes with each data update, not a continuous feed. Game categories exclude Just Chatting, IRL, Sports, Slots and other non-game categories. Promo image: Rockstar Games.</p>';
  }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function esrbIcon(e) { return window.esrbIconSvg(e.rating, e.label).replace('<img ', '<img class="esrb-icon" '); }
  function esrbBadge(e) {
    if (!e) return '';
    return '<div class="esrb" role="group" aria-label="ESRB rating ' + esc(e.label) + ': ' + esc(e.descriptors.join(', ')) + (e.interactive ? '. ' + esc(e.interactive) : '') + '">' + esrbIcon(e) +
      '<div class="esrb-d">' + e.descriptors.map(esc).join('<br>') + (e.interactive ? '<span class="esrb-i">' + esc(e.interactive) + '</span>' : '') + '</div></div>';
  }
  function openRatings(e, trigger) {
    var m = document.getElementById('g6-modal');
    if (!m) {
      m = document.createElement('div'); m.id = 'g6-modal'; m.className = 'g6-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'g6-modal-title'); m.setAttribute('aria-hidden', 'true');
      var card = document.createElement('div'); card.className = 'g6-modal-card';
      var x = document.createElement('button'); x.type = 'button'; x.className = 'g6-x'; x.setAttribute('aria-label', 'Close'); x.innerHTML = '&times;';
      var h3 = document.createElement('h3'); h3.id = 'g6-modal-title'; h3.textContent = 'Ratings summary';
      var badge = document.createElement('div'); badge.innerHTML = esrbBadge(e);
      var p1 = document.createElement('p'); p1.textContent = e.intro;
      var p2 = document.createElement('p'); p2.textContent = e.summary;
      var src = document.createElement('p'); src.style.cssText = 'font-size:.62rem;color:#777;letter-spacing:.05em'; src.innerHTML = 'Rating and summary: <a href="' + e.url + '" style="color:inherit" target="_blank" rel="noopener">' + esc(e.source) + '</a>. ESRB ratings are shown as a recreation.';
      [x, h3, badge, p1, p2, src].forEach(function (n) { card.appendChild(n); });
      m.appendChild(card); document.body.appendChild(m);
      var close = function () {
        if (!m.classList.contains('open')) return;
        m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); document.body.style.overflow = '';
        if (m._t && m._t.focus) m._t.focus();
      };
      m._close = close;
      x.addEventListener('click', close);
      m.addEventListener('click', function (ev) { if (ev.target === m) close(); });
      document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') close(); });
      m._x = x; m._card = card;
      void m.offsetWidth; // commit the hidden state so the first open animates too
    }
    m._t = trigger; m._card.scrollTop = 0;
    m.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden';
    requestAnimationFrame(function () { m.classList.add('open'); m._x.focus({ preventScroll: true }); });
  }
  var d = new Date(g.releaseDate + 'T12:00:00');
  function estCard() {
    var e = g.estimate, ae = g.auto && g.auto.estimate;
    if (ae && (!e || ae.unitsM >= e.unitsM)) e = ae;
    if (!e) return '';
    var who = e.analyst ? e.analyst + ' est.' : 'est.', when = e.through ? 'through ' + e.through : 'reported ' + e.date;
    return '<div class="g6-card g6-est"><div class="g6-num">' + e.unitsM + 'M</div><div class="g6-lbl"><a href="' + e.url + '" target="_blank" rel="noopener" style="color:inherit">Units sold to date (' + who + ', ' + when + ')</a></div></div>';
  }
  function grossCard() {
    var e = g.grossEstimate, ae = g.auto && g.auto.grossEstimate;
    if (ae && (!e || ae.usd >= e.usd)) e = ae;
    if (!e) return '';
    var who = e.analyst ? e.analyst + ' est.' : 'est.', when = e.through ? 'through ' + e.through : 'reported ' + e.date;
    return '<div class="g6-card g6-est"><div class="g6-num">$' + e.usd.toFixed(1) + 'B</div><div class="g6-lbl"><a href="' + e.url + '" target="_blank" rel="noopener" style="color:inherit">Gross sales to date (' + who + ', ' + when + ')</a></div></div>';
  }
  function marketingHtml() {
    var M = g.marketing; if (!M) return '';
    var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
    var card = function (c) { return '<a class="mk-card" href="' + c.url + '" target="_blank" rel="noopener">' + (c.img ? '<div class="mk-img"><img src="' + c.img + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' + (c.img2 ? '<img src="' + c.img2 + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : '') + '</div>' : '') + '<span class="mk-tag">' + esc(c.tag) + '</span><h4>' + esc(c.title) + '</h4><p>' + esc(c.text) + '</p><span class="mk-meta">' + esc(c.source) + ' \u00b7 ' + esc(c.date) + '</span></a>'; };
    return '<div class="mk">' +
      '<p class="section-label sub">// The Marketing Machine</p>' +
      '<div class="mk-sub">Miami: Welcome to Vice City</div>' +
      '<p class="mk-lead">' + esc(M.miamiNote) + '</p>' +
      '<div class="mk-grid m3">' + M.miami.map(card).join('') + '</div>' +
      '<div class="mk-sub">Around the world</div>' +
      '<div class="mk-grid m4">' + M.world.map(card).join('') + '</div>' +
      '</div>';
  }
  function heatHtml() {
    var H = g.heat; if (!H) return '';
    var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
    var card = function (c) { return '<a class="mk-card" href="' + c.url + '" target="_blank" rel="noopener">' + (c.img ? '<div class="mk-img"><img src="' + c.img + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>' : '') + '<span class="mk-tag">' + esc(c.tag) + '</span><h4>' + esc(c.title) + '</h4><p>' + esc(c.text) + '</p><span class="mk-meta">' + esc(c.source) + ' \u00b7 ' + esc(c.date) + '</span></a>'; };
    return '<div class="hv">' +
      '<p class="section-label sub">// Miami HEAT \u00d7 GTA VI</p>' +
      '<div class="hv-hero" style="background-image:linear-gradient(90deg,rgba(18,10,36,.92) 0%,rgba(18,10,36,.55) 55%,rgba(18,10,36,.25) 100%),url(' + "'" + H.bg + "'" + ')">' +
      '<div class="hv-kick">' + esc(H.kicker) + '</div><h3 class="hv-title">' + esc(H.title) + '</h3><p class="hv-lead">' + esc(H.lead) + '</p>' +
      '<div class="hv-tiles">' + H.tiles.map(function (t) { return '<div><b>' + esc(t.v) + '</b><span>' + esc(t.l) + '</span></div>'; }).join('') + '</div></div>' +
      '<div class="mk-sub">What went into it</div><div class="mk-grid m3">' + H.built.map(card).join('') + '</div>' +
      '<div class="mk-sub">The video game crossovers</div><div class="mk-grid m4">' + H.cross.map(card).join('') + '</div>' +
      '<p class="mk-foot">' + esc(H.foot) + ' ' + H.sources.map(function (x) { return '<a href="' + x.u + '" target="_blank" rel="noopener">' + esc(x.t) + '</a>'; }).join(' \u00b7 ') + '</p>' +
      '</div>';
  }
  function trackHtml() {
    var pts = (g.timeline || []).slice(), e = g.estimate, ae = g.auto && g.auto.estimate; if (ae && (!e || ae.unitsM >= e.unitsM)) e = ae;
    var ge = g.grossEstimate, age = g.auto && g.auto.grossEstimate; if (age && (!ge || age.usd >= ge.usd)) ge = age;
    var last = pts[pts.length - 1];
    if (e && last && e.unitsM > last.units + 0.05) pts.push({ date: e.date, label: 'Latest estimate', units: e.unitsM, usd: (ge && ge.usd) || e.usd || null, kind: 'estimate', who: e.analyst || e.source, note: e.through ? 'Through ' + e.through : '', url: e.url });
    else if (ge && last && ge.usd > (last.usd || 0) + 0.05) { last = pts[pts.length - 1] = Object.assign({}, last, { usd: ge.usd }); }
    if (!pts.length) return '';
    var cur = pts[pts.length - 1], curUsd = (ge && ge.usd >= (cur.usd || 0)) ? ge.usd : cur.usd;
    var fd = function (d) { var t = new Date(d + 'T12:00:00'); return t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
    var sm = window.innerWidth < 700, W = sm ? 420 : 1000, H = sm ? 270 : 230, L = sm ? 40 : 48, R = sm ? 24 : 40, T = 40, B = 34, F1 = sm ? 16 : 14, F2 = sm ? 12 : 11;
    var t0 = new Date(pts[0].date + 'T12:00:00').getTime(), t1 = new Date(cur.date + 'T12:00:00').getTime(), span = Math.max(t1 - t0, 864e5 * 3);
    var maxU = Math.ceil(cur.units / 20) * 20, X = function (d) { return L + (new Date(d + 'T12:00:00').getTime() - t0) / span * (W - L - R); }, Y = function (u) { return T + (1 - u / maxU) * (H - T - B); };
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p.date).toFixed(1) + ' ' + Y(p.units).toFixed(1); }).join(' ');
    var area = line + ' L' + X(cur.date).toFixed(1) + ' ' + (H - B) + ' L' + X(pts[0].date).toFixed(1) + ' ' + (H - B) + ' Z';
    var grid = [0, 20, 40, 60].filter(function (v) { return v <= maxU; }).map(function (v) { return '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="rgba(255,255,255,.08)"/><text x="' + (L - 8) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end" fill="#9a8fc4" font-size="' + F2 + '">' + v + 'M</text>'; }).join('');
    var dots = pts.map(function (p, i) {
      var x = X(p.date), y = Y(p.units), off = p.kind === 'official', col = off ? '#00e5ff' : '#e040fb', anchor = i === 0 ? 'start' : (i === pts.length - 1 ? 'end' : 'middle');
      return '<g><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (i === pts.length - 1 ? 7 : 5.5) + '" fill="' + (off ? col : '#0d0b1f') + '" stroke="' + col + '" stroke-width="2.5"><title>' + p.label + ': ' + p.units + 'M units' + (p.usd ? ', $' + p.usd.toFixed(2) + 'B' : '') + ' (' + (off ? 'official' : 'estimate') + ', ' + p.who + ')</title></circle>' +
        '<text x="' + x.toFixed(1) + '" y="' + (y - 13).toFixed(1) + '" text-anchor="' + anchor + '" fill="#fff" font-size="' + F1 + '" font-weight="700" font-family="Rajdhani,sans-serif">' + p.units + 'M</text>' +
        '<text x="' + x.toFixed(1) + '" y="' + (H - B + 16) + '" text-anchor="' + anchor + '" fill="#9a8fc4" font-size="' + F2 + '">' + fd(p.date) + '</text></g>';
    }).join('');
    var svg = '<svg class="g6-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Cumulative GTA VI units sold, in millions, by date"><defs><linearGradient id="g6a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e040fb" stop-opacity=".38"/><stop offset="1" stop-color="#e040fb" stop-opacity="0"/></linearGradient><linearGradient id="g6l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#00e5ff"/><stop offset="1" stop-color="#e040fb"/></linearGradient></defs>' + grid + '<path d="' + area + '" fill="url(#g6a)"/><path d="' + line + '" fill="none" stroke="url(#g6l)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>' + dots + '</svg>';
    var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
    var rows = pts.slice().reverse().map(function (p) {
      return '<div class="g6-msr"><div class="d">' + fd(p.date) + '</div><div class="l">' + esc(p.label) + '<small>' + esc(p.note || '') + '</small></div><div class="nn"><div class="n">' + p.units + 'M</div><div class="n">' + (p.usd ? '$' + p.usd.toFixed(p.usd % 1 ? 2 : 1) + 'B' : '—') + '</div></div><div class="s"><span class="g6-tag ' + (p.kind === 'official' ? 'o' : 'e') + '">' + (p.kind === 'official' ? 'Official' : 'Estimate') + '</span><br><a href="' + p.url + '" target="_blank" rel="noopener">' + esc(p.who) + '</a></div></div>';
    }).join('');
    return '<div class="g6-track"><div class="g6-thead">' +
      '<div><div class="g6-big">' + (curUsd ? '$' + curUsd.toFixed(1) + 'B' : '—') + '</div><div class="g6-bigl"><b>Gross sales to date</b><br>' + esc(cur.who) + ' est.<br>' + (cur.note ? esc(cur.note) : fd(cur.date)) + '</div></div>' +
      '<div><div class="g6-big">' + cur.units + 'M</div><div class="g6-bigl"><b>Units sold to date</b><br>' + esc(cur.who) + ' est.<br>Updated ' + fd(cur.date) + '</div></div></div>' +
      svg + '<div class="g6-leg"><span><i style="background:#00e5ff"></i>Official</span><span><i style="border:2px solid #e040fb;box-sizing:border-box"></i>Analyst estimate</span><span>Cumulative units sold</span></div>' +
      '<div class="g6-ms"><div class="g6-msr h" style="border-bottom:0;padding-bottom:.2rem"><div class="d">Date</div><div class="d">Milestone</div><div class="d" style="text-align:right">Units · Gross</div><div class="d" style="text-align:right">Source</div></div>' + rows + '</div></div>';
  }
  function storyHtml() {
    var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
    if (!g.preTimeline || !g.launchFacts) {
      return '<div class="g6-cols"><div><h3>Pre-sales</h3><ul>' + (g.preSales || []).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div><div><h3>Launch day</h3><ul>' + (g.launchDay || []).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div></div>';
    }
    var tl = g.preTimeline.map(function (e) {
      return '<div class="g6-ti' + (e.hi ? ' hi' : '') + '"><div class="dt">' + esc(e.date) + '</div><div class="tt">' + esc(e.title) + '</div><div class="tx">' + esc(e.text) + '</div></div>';
    }).join('');
    var facts = g.launchFacts.map(function (f) {
      return '<div class="g6-fact"><div class="fb">' + esc(f.big) + '</div><div class="fl">' + esc(f.label) + '</div><div class="ft">' + esc(f.text) + '</div></div>';
    }).join('');
    return '<div class="g6-story"><div><h3>The road to launch</h3><div class="g6-tl">' + tl + '</div></div><div><h3>Launch day &amp; after</h3><div class="g6-facts">' + facts + '</div></div></div>';
  }
  function autoHtml() {
    var a = g.auto; if (!a) return '';
    var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }, out = '';
    var L = a.latest;
    if (L && L.sentences && L.sentences.length) {
      out += '<div class="g6-note g6-auto"><strong>Latest from Take-Two</strong> · ' + esc(L.date) + ' · <a href="' + L.url + '" target="_blank" rel="noopener" style="color:var(--cyan)">' + esc(L.title) + '</a><br>' + esc(L.sentences[0]) + '</div>';
    }
    if (a.news && a.news.length) {
      out += '<div class="g6-note g6-auto"><strong>In the news</strong> (updated nightly)<ul style="margin:.5rem 0 0 1.1rem;padding:0">' + a.news.slice(0, 4).map(function (n) { return '<li><a href="' + n.url + '" target="_blank" rel="noopener" style="color:inherit">' + esc(n.title) + '</a> <span style="color:var(--sub)">— ' + esc(n.source) + ', ' + esc(n.date) + '</span></li>'; }).join('') + '</ul></div>';
    }
    return out;
  }
  root.innerHTML =
    '<p class="section-label">// Grand Theft Auto VI</p>' +
    '<div class="g6-head"><div class="g6-coverwrap"><img class="g6-cover" id="g6-cover" alt="Grand Theft Auto VI cover" referrerpolicy="no-referrer"><span class="g6-flame" title="Trending now">' + window.g6Flame + '</span>' + (g.esrb ? '<span class="esrb-corner g6-esrb-corner" title="ESRB: ' + g.esrb.label + '">' + window.esrbIconSvg(g.esrb.rating, g.esrb.label) + '</span>' : '') + '</div><div class="g6-hmain"><div class="g6-titlerow"><h2 class="demo-title">The Biggest<br>Launch Ever.</h2></div><p style="color:var(--sub);font-size:.82rem;max-width:56ch;margin-top:1rem">' + g.developer + '<br>' + g.publisher + '<br>Released ' + d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) + '<br>' + g.platforms.split(' — ').join('<br>') + '<br>' + g.price.split(' · ').join('<br>') + '</p>' + (g.esrb ? '<button type="button" class="g6-btn g6-btn-m" data-g6-rs aria-haspopup="dialog">Ratings summary</button>' : '') + '</div>' + (g.esrb ? '<div class="g6-esrb-col">' + esrbBadge(g.esrb) + '<button type="button" class="g6-btn" id="g6-rs" data-g6-rs aria-haspopup="dialog">Ratings summary</button></div>' : '') + '</div>' +
    marketingHtml() +
    heatHtml() +
    trackHtml() +
    '<div class="g6-grid">' +
    '<div class="g6-card"><div class="g6-num">$' + g.official.dayOneRetailUSD + 'B</div><div class="g6-lbl">Day-one retail sales (Rockstar est.)</div></div>' +
    '<div class="g6-card"><div class="g6-num">' + g.official.preReleaseUnitsM + 'M</div><div class="g6-lbl">Units sold pre-release</div></div>' +
    '<div class="g6-card"><div class="g6-num">' + g.metacritic + '</div><div class="g6-lbl">Metacritic score</div></div>' +
    '</div>' +
    storyHtml() +
    autoHtml() +
    '<p class="section-label sub">// In context (USD billions)</p>' +
    bars.map(function (b) { return '<div class="g6-bar"><div class="m"><span>' + b.l + '</span><span>$' + b.v.toFixed(2) + 'B</span></div><div class="t"><div class="f" style="width:' + (b.v / max * 100).toFixed(1) + '%' + (b.hi ? '' : ';opacity:.55') + '"></div></div></div>'; }).join('') +
    twitchHtml() +
    '<div class="g6-note"><strong>Independent estimate:</strong> Sensor Tower put digital sales through Nov 19 at about $' + g.independent.revenueUSD + 'B on about ' + g.independent.unitsM + 'M copies (about ' + Math.round(g.independent.ps5Share * 100) + '% PS5). ' + g.independent.note + '<br><br><strong>Read with care:</strong> ' + g.official.note + '</div>' +
    '<p style="font-size:.78rem;color:#ddd;line-height:1.7"><strong style="color:var(--cyan)">What is next:</strong> ' + g.next + '</p>' +
    '<p style="font-size:.7rem;color:var(--sub);margin-top:.8rem">' + cirTxt + '</p>' +
    '<p style="margin-top:1rem;font-size:.6rem;color:#555;line-height:1.8;letter-spacing:.05em">Sources (as of ' + g.asOf + '): ' + g.sources.map(function (s) { return '<a href="' + s.u + '" style="color:inherit">' + s.t + '</a>'; }).join(' · ') + '</p>';
  document.querySelectorAll('[data-g6-rs]').forEach(function (b) { if (g.esrb) b.addEventListener('click', function () { openRatings(g.esrb, b); }); });
  (function () { var fit = function () { var m = document.querySelector('.g6-hmain'), w = document.querySelector('.g6-coverwrap'); if (!m || !w) return; w.style.width = window.innerWidth > 700 ? Math.round(m.offsetHeight * 0.75) + 'px' : ''; }; fit(); window.addEventListener('resize', fit); window.addEventListener('load', fit); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit); })();
  var gi = (window.LIVE.images || {})['Grand Theft Auto VI']; if (gi) document.getElementById('g6-cover').src = gi;
})();
</script>
</body>`);

// 7. Facts-driven sections (curated facts.json): platforms, scale, economy, industry, timeline, hero
rep('  const playerData = [', '  const F0 = (LIVE.facts || null);\n  const playerData = [');
h = h.replace(/(const playerData = \[[\s\S]*?\];)/, `$1
  if (F0) { const g = F0.global, b = v => v >= 1 ? v.toFixed(2) + 'B' : Math.round(v * 1000) + 'M';
    playerData[0] = { name: '📱 Mobile', val: g.mobile.playersB, max: g.mobile.playersB, color: 'var(--magenta)', label: b(g.mobile.playersB) };
    playerData[1] = { name: '🖥️ PC', val: g.pc.playersB, max: g.mobile.playersB, color: '#7c3aed', label: b(g.pc.playersB) };
    playerData[2] = { name: '🎮 Console', val: g.console.playersB, max: g.mobile.playersB, color: 'var(--cyan)', label: b(g.console.playersB) }; }`);
h = h.replace(/(const revenueData = \[[\s\S]*?\];)/, `$1
  if (F0) { const g = F0.global, d = v => '$$' + v.toFixed(1) + 'B';
    revenueData[0] = { name: '📱 Mobile', val: g.mobile.revB, max: g.mobile.revB, color: 'var(--magenta)', label: d(g.mobile.revB) };
    revenueData[1] = { name: '🎮 Console', val: g.console.revB, max: g.mobile.revB, color: 'var(--cyan)', label: d(g.console.revB) };
    revenueData[2] = { name: '🖥️ PC', val: g.pc.revB, max: g.mobile.revB, color: '#7c3aed', label: d(g.pc.revB) }; }`);


// age bars -> motivations (ESA 2026 text)
h = h.replace(/(\/\/ AGE BARS\s*)\[[\s\S]*?\]\.forEach\(b => \{/, `$1(LIVE.facts ? LIVE.facts.esa.why.map(w => ({ cat: w[0], val: w[1] })) : [
    { cat: 'Ages 18–34', val: 38 }, { cat: 'Ages 35–49', val: 29 }, { cat: 'Ages 50+', val: 29 }]).forEach(b => {`);

// jobs by state (direct industry jobs, ESA 2026 Economic Impact Report)
h = h.replace(/(const jobsCont = document\.getElementById\('jobs-bars'\);\s*)\[[\s\S]*?\]\.forEach\(j => \{/, `$1(LIVE.facts ? LIVE.facts.economy.states.map(s => ({ state: s[0], pct: Math.round(s[1] * 10) / 10 })).concat([{ state: 'All Others', pct: Math.round((100 - LIVE.facts.economy.states.reduce((a, s) => a + s[1], 0)) * 10) / 10 }]) : [
    { state: 'California', pct: 42 }, { state: 'Washington', pct: 8 }, { state: 'Texas', pct: 7 }, { state: 'New York', pct: 7 }, { state: 'Florida', pct: 6 }, { state: 'All Others', pct: 30 }]).forEach(j => {`);

// industry chart
h = h.replace(/const cmpTotal = [^\n]*\n\s*\[[\s\S]*?\]\.forEach\(\(ind, i\) => \{/, `const FI = LIVE.facts && LIVE.facts.industry.items;
  const cmpItems = FI ? (function () {
    const by = n => FI.find(x => x.name === n), mus = by('Global Recorded Music').val, box = by('Global Box Office').val;
    const sp = ['NFL', 'NBA', 'MLB', 'NHL'].reduce((a, n) => a + by(n).val, 0);
    const f = v => '$$' + (Math.round(v * 10) / 10) + 'B';
    const out = [];
    FI.slice(0, 2).forEach(x => out.push({ name: x.name, val: x.val, type: x.type, label: f(x.val), period: x.period }));
    out.push({ name: 'Music + Box Office Combined', val: mus + box, type: 'is-music', label: f(mus + box), divider: true });
    FI.slice(2).forEach(x => out.push({ name: x.name, val: x.val, type: x.type, label: f(x.val), period: x.period }));
    out.push({ name: 'Top 4 Sports Leagues (Total)', val: sp, type: 'is-sports', label: f(sp), divider: true });
    return out; })() : [
    { name: 'Global Video Games', val: 224, type: 'is-gaming', label: '$224B' }, { name: 'Global Streaming (OTT)', val: 95, type: 'is-stream', label: '$95B' }];
  const CMPMAX = Math.max.apply(null, cmpItems.map(x => x.val));
  const cmpTotal = FI ? FI.reduce((a, x) => a + x.val, 0) : 224 + 95 + 62.6 + 33 + 29.6 + 23 + 13 + 12.1 + 6.6;
  cmpItems.forEach((ind, i) => {`);
rep('data-pct="${(ind.val/224)*100}"', 'data-pct="${(ind.val/CMPMAX)*100}"');
h = h.replace(/<span class="cmp-name\$\{isG \? ' highlight' : ''\}">\$\{ind\.name\}<\/span>/, `<span class="cmp-name\${isG ? ' highlight' : ''}" title="\${ind.period || ''}">\${ind.name}\${ind.period ? '<small style="display:block;font-size:.55rem;color:var(--sub);opacity:.7">' + ind.period + '</small>' : ''}</span>`);

// --- runtime text hydration for static markup
rep('</body>', `<script>
(function () {
  var F = (window.LIVE || {}).facts; if (!F) return;
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var fmt = function (n, d) { return n.toLocaleString('en-US', { maximumFractionDigits: d == null ? 1 : d }); };
  var e = F.esa, g = F.global, ec = F.economy, ind = F.industry.items;
  var byN = function (n) { return ind.filter(function (x) { return x.name === n; })[0].val; };

  // hero
  var hs = $$('.hero-stat');
  if (hs[0]) { $('.val', hs[0]).textContent = e.weeklyPct + '%'; $('.lbl', hs[0]).textContent = 'play weekly (ESA ' + e.edition + ')'; }
  if (hs[1]) { $('.val', hs[1]).textContent = '$' + e.spend2025B + 'B'; $('.lbl', hs[1]).textContent = '2025 U.S. spending'; }
  if (hs[2]) $('.val', hs[2]).textContent = String(e.avgAge);
  if (hs[3]) { $('.val', hs[3]).textContent = Math.round(ec.jobs / 1000) + 'K'; $('.lbl', hs[3]).textContent = 'U.S. jobs supported'; }
  var sub = $('.hero-sub'); if (sub) sub.textContent = fmt(e.playersM) + ' million Americans play video games, and ' + e.weeklyPct + '% play every week. The industry has transformed from a niche hobby into one of the nation\\'s most powerful cultural and economic forces.';

  // key stats cards
  var cards = $$('#players .stat-card'), set = function (i, target, suffix, title, desc) { var c = cards[i]; if (!c) return; var s = $('.counter', c); s.dataset.target = target; s.dataset.suffix = suffix; $('.title', c).textContent = title; $('.desc', c).textContent = desc; };
  set(0, e.playersM, 'M', 'U.S. Players', 'Americans aged 5–90 who play video games (ESA ' + e.edition + ' Essential Facts).');
  set(1, e.avgAge, ' yrs', 'Average Player Age', 'The average U.S. player is ' + e.avgAge + ' years old — gaming is a lifelong habit.');
  set(2, e.parentsPlayPct, '%', 'Parents Who Play', 'of American parents play video games; ' + e.parentsPlayWithKidsPct + '% of them have played with their children.');
  set(3, e.playWithOthersPct, '%', 'Play With Others', 'of players 8+ play with others, online or in person.');
  var BEN = (window.LIVE.esa || {}).benefits || {};
  set(4, BEN.stress || 78, '%', 'Say Games Relieve Stress', 'of U.S. adults agree video games provide stress relief.');
  set(5, BEN.mental || 79, '%', 'Say Games Stimulate the Mind', 'of U.S. adults agree video games provide mental stimulation.');

  // "who's playing": replace age bars with motivations (verified text)
  var ab = $('#age-bars'); if (ab) { $('p', ab).textContent = 'Why Adults Play (ESA ' + e.edition + ')'; }
  var s1 = $$('.sentiment-card .sentiment-label');
  if (s1[3]) { s1[3].innerHTML = 'of adults agree<br>games are fun'; $('.sentiment-pct', s1[3].parentNode).textContent = e.funPct + '%'; }
  if (s1[4]) { s1[4].innerHTML = 'of parents say games offer more<br>benefits than social media'; $('.sentiment-pct', s1[4].parentNode).textContent = e.parentsMoreBenefitsThanSocialPct + '%'; }
  var sp = $$('#sentiment p').filter(function (p) { return /U\\.S\\. adults overwhelmingly/.test(p.textContent); })[0]; if (sp) sp.textContent = 'U.S. adults overwhelmingly agree that video games provide real social and emotional value (ESA ' + e.edition + ').';

  // platforms
  var pl = $$('.platform-cards-grid .stat-card'), P = [g.mobile, g.console, g.pc];
  var tot = g.totalRevB, row = function (c, i, label, val) { var r = $$('.desc > div', c)[i]; if (r) { $$('span', r)[0].textContent = label; $$('span', r)[1].textContent = val; } };
  var bn = function (v) { return v >= 1 ? v.toFixed(2) + 'B' : Math.round(v * 1000) + 'M'; };
  pl.forEach(function (c, i) {
    var p = P[i]; $('.number', c).textContent = bn(p.playersB); $('.title', c).textContent = 'Players Worldwide (' + g.forecastYear + ' forecast)';
    row(c, 0, 'Global Revenue ' + g.revenueYear, '$' + p.revB + 'B'); row(c, 1, 'Share of Revenue', '~' + Math.round(p.revB / tot * 100) + '%');
  });
  row(pl[0], 2, 'Revenue ' + g.forecastYear + ' (forecast)', '$' + g.mobile.forecastRevB + 'B');
  row(pl[1], 2, 'PS5 Units Shipped', fmt(g.ps5M) + 'M');
  row(pl[2], 2, 'Steam Peak Users', fmt(g.steamPeakM) + 'M');
  var pd = $$('.platform-cards-grid .stat-card > div:last-child');
  if (pd[0]) pd[0].textContent = 'Largest platform by players and revenue, with $' + g.mobile.revB + 'B in ' + g.revenueYear + ' sales. Casual and hypercasual genres dominate; growth is led by Southeast Asia, India and Latin America.';
  if (pd[1]) pd[1].textContent = 'PlayStation 5 has shipped ' + fmt(g.ps5M) + 'M units; Nintendo Switch has passed ' + fmt(g.switchM) + 'M and Switch 2 is at ' + fmt(g.switch2M) + 'M (as of ' + g.unitsAsOf + ').';
  if (pd[2]) pd[2].textContent = 'Steam set an all-time concurrent-user record of ' + fmt(g.steamPeakM) + 'M on ' + g.steamPeakDate + '. PC dominates esports, MMORPGs and strategy genres.';
  $$('#platforms .section-label').forEach(function (el) { if (/Gaming Platforms/.test(el.textContent)) el.textContent = '// Gaming Platforms ' + g.revenueYear + '–' + g.forecastYear; });
  $$('#platforms p').forEach(function (el) {
    if (/Platform Comparison/.test(el.textContent)) el.textContent = 'Platform Comparison — players ' + g.forecastYear + ' (forecast) · revenue ' + g.revenueYear;
    if (/^Sources: Newzoo/.test(el.textContent.trim())) el.innerHTML = 'Sources: <a style="color:inherit" href="' + g.urls[0] + '">Newzoo via PocketGamer.biz</a> · <a style="color:inherit" href="' + g.urls[1] + '">Newzoo via GamesBeat</a> · <a style="color:inherit" href="' + g.urls[2] + '">Nintendo IR</a> · Sony FY2026 Q2 · Steam. Player counts overlap across platforms (a player = played a digital game in the last six months).';
  });
  var cn = $('#platforms .compare-note'); if (cn) cn.innerHTML = 'Mobile dominates in players and revenue, but console and PC are far from small: ' + '$' + g.console.revB + 'B and $' + g.pc.revB + 'B in ' + g.revenueYear + '. The global market reached <strong style="color:var(--text)">$' + g.totalRevB + 'B</strong> (+9.1%) and is forecast at $' + g.forecastTotalRevB + 'B in ' + g.forecastYear + '.';

  // scale / faith
  var dv = $('.img-divider-text'); if (dv) dv.textContent = g.playersB.toFixed(2) + ' Billion';
  var ds = $('.img-divider-sub'); if (ds) ds.textContent = 'Gamers worldwide (Newzoo ' + g.forecastYear + ' forecast) — more than Christianity\\'s total following';
  var fg = $('#faith-global'), fu = $('#faith-us');
  if (fg) {
    var nums = $$('.faith-num', fg), lbls = $$('.faith-label', fg), bars = $$('.faith-bar-fill', fg), subs = $$('.faith-bar-subtext', fg);
    nums[0].textContent = g.playersB.toFixed(2) + ' Billion'; lbls[0].textContent = 'Video game players worldwide (' + g.forecastYear + ' forecast, Newzoo)'; bars[0].dataset.width = 100; subs[0].textContent = 'Played a digital game in the last six months';
    nums[1].textContent = g.christiansB + ' Billion'; lbls[1].textContent = 'Christians worldwide (' + g.christiansYear + ', ' + g.christiansSource + ')'; bars[1].dataset.width = Math.round(g.christiansB / g.playersB * 100); subs[1].textContent = g.christiansPct + '% of world population · ' + Math.round(g.christiansB / g.playersB * 100) + '% the size of the gamer community';
    $('.faith-verdict', fg).innerHTML = 'There are <span class="highlight">' + fmt((g.playersB - g.christiansB) * 1000, 0) + ' million more</span> gamers than Christians on Earth, using Newzoo\\'s ' + g.forecastYear + ' forecast and the ' + g.christiansSource + '\\'s ' + g.christiansYear + ' estimate. Different dates and definitions — treat as an order-of-magnitude comparison.';
  }
  if (fu) {
    var n2 = $$('.faith-num', fu), l2 = $$('.faith-label', fu), b2 = $$('.faith-bar-fill', fu), s2 = $$('.faith-bar-subtext', fu);
    var pctG = Math.round(e.playersM / g.usPopM * 100);
    n2[0].textContent = fmt(e.playersM) + ' Million'; l2[0].textContent = 'U.S. video game players (ESA ' + e.edition + ')'; b2[0].dataset.width = pctG; s2[0].textContent = pctG + '% of U.S. population (' + fmt(g.usPopM) + 'M, Census ' + g.usPopYear + ')';
    n2[1].textContent = g.usChristianAdultPct + '% of adults'; l2[1].textContent = 'U.S. adults who are Christian (Pew RLS 2023–24)'; b2[1].dataset.width = g.usChristianAdultPct; s2[1].textContent = 'Share of U.S. adults (Pew\\'s 2026 survey shows about 61%)';
    $('.faith-verdict', fu).innerHTML = 'Roughly <span class="highlight">' + pctG + '%</span> of Americans play video games and <span class="highlight">' + g.usChristianAdultPct + '%</span> of adults identify as Christian — the two shares are now about level. (Different bases: all residents vs. adults.)';
  }
  $$('#faith p').forEach(function (el) {
    if (/Christianity is the world/.test(el.textContent)) el.textContent = 'Christianity is the world\\'s most followed religion with about ' + g.christiansB + ' billion adherents (' + g.christiansSource + ', ' + g.christiansYear + '). The global gaming community is larger — and in the U.S., the two audiences are now about the same size.';
    if (/^\\s*Sources: ESA/.test(el.textContent)) el.innerHTML = 'Sources: <a style="color:inherit" href="' + e.url + '">ESA Essential Facts ' + e.edition + '</a> · <a style="color:inherit" href="' + g.urls[1] + '">Newzoo ' + g.forecastYear + ' (via GamesBeat)</a> · <a style="color:inherit" href="' + g.urls[3] + '">World Christian Database</a> · <a style="color:inherit" href="' + g.urls[4] + '">Pew Religious Landscape Study</a> · U.S. Census Bureau. "Gamers" = anyone who plays video games; "Christians" = self-identified adherents. These groups overlap.';
  });

  // economy
  var eb = $('.eco-big'); if (eb) eb.textContent = '$' + ec.impactB + 'B';
  var el2 = $('.eco-label'); if (el2) el2.textContent = 'Total economic impact generated by the U.S. video game industry in ' + ec.year + ', contributing $' + ec.gdpB + ' billion to U.S. GDP — while supporting ' + fmt(ec.jobs, 0) + ' American jobs (' + fmt(ec.directJobs, 0) + ' directly in the industry).';
  var ev = $$('#economy .hero-stat'); if (ev[0]) { $('.val', ev[0]).textContent = '$' + e.spend2025B + 'B'; $('.lbl', ev[0]).textContent = 'Consumer spending 2025'; } if (ev[1]) { $('.val', ev[1]).textContent = '$' + e.contentSpend2025B + 'B'; $('.lbl', ev[1]).textContent = 'Of which: game content'; }
  $$('#economy p').forEach(function (el) { if (/Jobs by State/.test(el.textContent)) el.textContent = 'Direct Industry Jobs by State (% of ' + fmt(ec.directJobs, 0) + ', ESA ' + ec.year + ')'; });

  // industry comparison
  var G = ind[0].val, ST = ind[1].val, BX = byN('Global Box Office'), MU = byN('Global Recorded Music');
  var SP = byN('NFL') + byN('NBA') + byN('MLB') + byN('NHL'), ALL = ind.filter(function (x) { return x.type !== 'is-gaming' && x.type !== 'is-stream'; }).reduce(function (a, x) { return a + x.val; }, 0), diff = G - ALL;
  var f1 = function (v) { return '$' + (Math.round(v * 10) / 10) + 'B'; };
  var h2 = $('#compare .demo-title'); if (h2) h2.innerHTML = 'Gaming vs.<br>The Rest.';
  var cnote = $('#compare .compare-note'); if (cnote) cnote.innerHTML = 'Global video games generated <strong style="color:var(--magenta)">' + f1(G) + '</strong> in ' + g.revenueYear + ' (Newzoo) — about ' + (G / BX).toFixed(1) + '× the global box office and ' + (G / MU).toFixed(1) + '× global recorded music, and well beyond the four major U.S. sports leagues combined (' + f1(SP) + '). Only online video streaming comes close.';
  var cb = $('.callout-big'); if (cb) cb.textContent = (G / BX).toFixed(1) + '×';
  var cd = $('.callout-desc'); if (cd) cd.innerHTML = 'Global video game revenue is <strong>' + (G / BX).toFixed(1) + '× larger</strong> than the global box office (' + f1(BX) + ') and <strong>' + (G / MU).toFixed(1) + '× larger</strong> than global recorded music (' + f1(MU) + '). It is <strong>' + (G / SP).toFixed(1) + '× the NFL, NBA, MLB and NHL combined</strong>.';
  var eq = $('.combined-equation'); if (eq) eq.innerHTML = '<div class="eq-grid">' + [['Box Office', BX], ['Music', MU], ['NFL', byN('NFL')], ['NBA', byN('NBA')], ['MLB', byN('MLB')], ['NHL', byN('NHL')]].map(function (x) { return '<div class="eq-box"><span class="eq-name">' + x[0] + '</span><strong>' + f1(x[1]) + '</strong></div>'; }).join('') + '</div><div class="eq-sep"></div><div class="eq-sum"><strong>' + f1(ALL) + '</strong></div>';
  var eyb = $('.combined-eyebrow'); if (eyb) eyb.textContent = 'Film, music & U.S. pro sports combined (streaming shown separately)';
  $$('.verdict-label').forEach(function (el) { if (/Others/i.test(el.textContent)) el.textContent = 'Film + Music + Sports'; });
  (function () {
    var sum = $('.eq-sum'); if (!sum) return; var n = $('strong', sum); if (!n) return;
    function fit() {
      n.style.fontSize = '40px';
      var h = sum.clientHeight, w = sum.clientWidth, nw = n.getBoundingClientRect().width || 1;
      n.style.fontSize = Math.max(32, Math.min(h * 0.82, (w * 0.92) * 40 / nw)) + 'px';
    }
    fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(sum);
    window.addEventListener('resize', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  })();
  var vo = $('.verdict-num.other'); if (vo) vo.textContent = f1(ALL); var vg = $('.verdict-num.gaming'); if (vg) vg.textContent = f1(G);
  var vs = $('.verdict-summary'); if (vs) vs.innerHTML = 'Video games generate <strong style="color:var(--magenta)">' + f1(diff) + ' more</strong> than the global box office, all recorded music, and the four major U.S. sports leagues <em>put together</em>. Online video streaming (' + f1(ST) + ', a different measure: subscription + transactional revenue) is charted above but left out of this total.';
  (function () {
    var sec = $('#compare .section-inner'), srcEl = $('.compare-source'); if (!sec || !srcEl) return;
    var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
    var fv = function (v) { return '$' + (Math.round(v * 10) / 10) + 'B'; };
    var COL = { 'Global Box Office': '#7c4dff', 'Global Recorded Music': '#b36bff', 'NFL': '#00e5ff', 'NBA': '#22b8e0', 'MLB': '#3f8fd6', 'NHL': '#6f7fe8' };
    var short = { 'Global Box Office': 'Box office', 'Global Recorded Music': 'Recorded music' };
    var others = ind.filter(function (x) { return x.type !== 'is-gaming' && x.type !== 'is-stream'; });
    var top = Math.max(G, ST), total8 = ind.reduce(function (a, x) { return a + x.val; }, 0);
    var seg = others.map(function (x) { return '<span class="cx-seg" title="' + esc(x.name) + ': ' + fv(x.val) + '" style="width:' + (x.val / top * 100).toFixed(2) + '%;background:' + (COL[x.name] || '#7c4dff') + '"></span>'; }).join('');
    var legend = others.map(function (x) { return '<span class="cx-chip"><i style="background:' + (COL[x.name] || '#7c4dff') + '"></i>' + esc(short[x.name] || x.name) + ' <b>' + fv(x.val) + '</b></span>'; }).join('');
    var tiles = [
      { n: (G / BX).toFixed(1) + '×', l: 'the global box office', s: fv(G) + ' vs ' + fv(BX) },
      { n: (G / MU).toFixed(1) + '×', l: 'global recorded music', s: fv(G) + ' vs ' + fv(MU) },
      { n: (G / byN('NFL')).toFixed(1) + '×', l: 'the NFL', s: fv(G) + ' vs ' + fv(byN('NFL')) },
      { n: (G / SP).toFixed(1) + '×', l: 'the NFL, NBA, MLB and NHL combined', s: fv(G) + ' vs ' + fv(SP) }
    ].map(function (t) { return '<div class="cx-tile"><div class="tn">' + t.n + '</div><div class="tl">Larger than ' + esc(t.l) + '</div><div class="ts">' + esc(t.s) + '</div></div>'; }).join('');
    var ranked = ind.slice().sort(function (a, c) { return c.val - a.val; }), mx = ranked[0].val;
    var rows = ranked.map(function (x, i) {
      var cls = x.type === 'is-gaming' ? ' g' : x.type === 'is-stream' ? ' s' : '';
      return '<div class="cx-lrow' + cls + '"><div class="rk">' + (i + 1) + '</div><div class="nm">' + esc(x.name) + '<small>' + esc(x.period) + '</small></div><div class="bar"><div class="fl" style="width:' + (x.val / mx * 100).toFixed(1) + '%' + (cls ? '' : ';background:' + (COL[x.name] || '#7c4dff')) + '"></div></div><div class="vl">' + fv(x.val) + '<small>' + (x.val / total8 * 100).toFixed(1) + '% of total</small></div></div>';
    }).join('');
    var h = '<div class="cx">' +
      '<div class="cx-panel"><div class="cx-h">Head to head · ' + esc(String(g.revenueYear)) + '</div>' +
      '<div class="cx-row"><div class="cl">Video games<small>Newzoo</small></div><div class="ct"><div class="cx-fill"></div></div><div class="cv g">' + fv(G) + '</div></div>' +
      '<div class="cx-row"><div class="cl">Everything else, combined<small>Film + music + four U.S. leagues</small></div><div class="ct"><div class="cx-stack" style="width:' + (ALL / top * 100).toFixed(2) + '%">' + seg + '</div></div><div class="cv">' + fv(ALL) + '</div></div>' +
      '<div class="cx-legend">' + legend + '</div>' +
      '<div class="cx-verdict"><span class="vbig">+' + fv(diff) + '</span><span class="vtx">more from video games alone than the box office, all recorded music and the four major U.S. sports leagues put together.</span></div></div>' +
      '<div class="cx-tiles">' + tiles + '</div>' +
      '<div class="cx-panel"><div class="cx-h">The full ranking</div><div class="cx-board">' + rows + '</div>' +
      '<p class="cx-foot">Online video streaming (' + fv(ST) + ') is a different measure (subscription + transactional revenue, excluding ads), so it is ranked here but left out of the combined total.</p></div>' +
      '</div>';
    var wrap = document.createElement('div'); wrap.innerHTML = h; sec.insertBefore(wrap.firstChild, srcEl);
  })();
  var cs = $('.compare-source'); if (cs) cs.innerHTML = 'Sources: Newzoo (via PocketGamer.biz) · <a style="color:inherit" href="' + F.industry.urls[0] + '">Gower Street</a> · <a style="color:inherit" href="' + F.industry.urls[1] + '">IFPI Global Music Report 2026</a> · <a style="color:inherit" href="' + F.industry.urls[2] + '">Omdia</a> · Forbes league valuations (NFL, NBA) · <a style="color:inherit" href="' + F.industry.urls[3] + '">MLB 2024 (latest official total)</a> · NHL 2025–26 projection (Bettman). Periods are shown under each bar; sources use different definitions.';

  // timeline
  var tl = $('.timeline'); if (tl) {
    var items = $$('.timeline-item', tl);
    items.forEach(function (it) { var y = $('.timeline-year', it).textContent; if (y === '2024') $('.timeline-fact', it).innerHTML = 'Average player age was <strong>36</strong>. Mobile gaming reached <strong>78%</strong> of U.S. players and online play <strong>90%</strong>. Global player count reached about 3.1 billion.'; if (y === '2025') $('.timeline-fact', it).innerHTML = 'U.S. consumer spending reached <strong>$' + e.spend2025B + ' billion</strong> (+1.4%), led by subscriptions and mobile. Global games revenue passed <strong>$' + g.totalRevB + ' billion</strong> for the first time.'; });
    var n = items[items.length - 1].cloneNode(true); $('.timeline-year', n).textContent = '2026';
    var gt = (window.LIVE.gta || {}), gs = gt.official ? ' Grand Theft Auto VI launched Nov 19 with an estimated <strong>$' + gt.official.dayOneRetailUSD + ' billion</strong> in day-one retail sales.' : '';
    $('.timeline-fact', n).innerHTML = 'ESA reports <strong>' + fmt(e.playersM) + ' million</strong> U.S. players (' + e.weeklyPct + '% play weekly) with an average age of <strong>' + e.avgAge + '</strong>. Steam hit <strong>' + fmt(g.steamPeakM) + ' million</strong> concurrent users and Nintendo Switch 2 passed ' + fmt(g.switch2M) + ' million units.' + gs;
    tl.appendChild(n); n.classList.add('visible');
  }

  // footer
  var fn = $$('.footer-note'); if (fn[0]) fn[0].innerHTML = 'Data: ESA Essential Facts ' + e.edition + ' and ' + ec.year + ' Economic Impact Report (theesa.com) · Circana · Newzoo · Box Office Mojo · Take-Two / Rockstar. Each section lists its own sources and dates.';
  if (fn[1]) fn[1].innerHTML = 'Religion data: World Christian Database (' + g.christiansYear + ' estimate, Oct 2026 update) and Pew Research Center Religious Landscape Study 2023–24 with its 2026 follow-up survey.';
})();
</script>
</body>`);


// US flag graphic instead of the flag emoji (Windows shows the emoji as the letters "US")
h = h.split('\u{1F1FA}\u{1F1F8}').join("<svg class=\"us-flag\" viewBox=\"0 0 19 10\" width=\"22\" height=\"12\" role=\"img\" aria-label=\"United States flag\" style=\"vertical-align:-1px;margin-right:.35rem;border-radius:1px\"><rect width=\"19\" height=\"10\" fill=\"#fff\"/><rect y=\"0.000\" width=\"19\" height=\"0.769\" fill=\"#B22234\"/><rect y=\"1.538\" width=\"19\" height=\"0.769\" fill=\"#B22234\"/><rect y=\"3.077\" width=\"19\" height=\"0.769\" fill=\"#B22234\"/><rect y=\"4.615\" width=\"19\" height=\"0.769\" fill=\"#B22234\"/><rect y=\"6.154\" width=\"19\" height=\"0.769\" fill=\"#B22234\"/><rect y=\"7.692\" width=\"19\" height=\"0.769\" fill=\"#B22234\"/><rect y=\"9.231\" width=\"19\" height=\"0.769\" fill=\"#B22234\"/><rect width=\"7.6\" height=\"5.385\" fill=\"#3C3B6E\"/><circle cx=\"0.65\" cy=\"0.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"1.85\" cy=\"0.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"3.05\" cy=\"0.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"4.25\" cy=\"0.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"5.45\" cy=\"0.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"6.65\" cy=\"0.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"1.25\" cy=\"1.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"2.45\" cy=\"1.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"3.65\" cy=\"1.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"4.85\" cy=\"1.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"6.05\" cy=\"1.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"0.65\" cy=\"1.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"1.85\" cy=\"1.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"3.05\" cy=\"1.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"4.25\" cy=\"1.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"5.45\" cy=\"1.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"6.65\" cy=\"1.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"1.25\" cy=\"2.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"2.45\" cy=\"2.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"3.65\" cy=\"2.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"4.85\" cy=\"2.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"6.05\" cy=\"2.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"0.65\" cy=\"2.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"1.85\" cy=\"2.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"3.05\" cy=\"2.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"4.25\" cy=\"2.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"5.45\" cy=\"2.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"6.65\" cy=\"2.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"1.25\" cy=\"3.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"2.45\" cy=\"3.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"3.65\" cy=\"3.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"4.85\" cy=\"3.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"6.05\" cy=\"3.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"0.65\" cy=\"3.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"1.85\" cy=\"3.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"3.05\" cy=\"3.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"4.25\" cy=\"3.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"5.45\" cy=\"3.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"6.65\" cy=\"3.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"1.25\" cy=\"4.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"2.45\" cy=\"4.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"3.65\" cy=\"4.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"4.85\" cy=\"4.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"6.05\" cy=\"4.00\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"0.65\" cy=\"4.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"1.85\" cy=\"4.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"3.05\" cy=\"4.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"4.25\" cy=\"4.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"5.45\" cy=\"4.50\" r=\"0.17\" fill=\"#fff\"/><circle cx=\"6.65\" cy=\"4.50\" r=\"0.17\" fill=\"#fff\"/></svg>");

// 8. ESRB corner icons on every game card, flame + ESRB on the GTA VI mobile card
rep('</head>', '<script>' + String.raw`
window.ESRB_FILES = { 'E': 'E', 'E10+': 'E10plus', 'T': 'T', 'M': 'M', 'AO': 'AO', 'RP': 'RP' };
window.esrbIconSvg = function (rating, label) { // name kept for callers; returns the ESRB vector icon (assets/esrb/*.svg) as an <img>
  var f = window.ESRB_FILES[rating] || 'RP';
  return '<img src="assets/esrb/' + f + '.svg?v=' + (window.BUILD_V || '') + '" alt="ESRB rating ' + String(label).replace(/"/g, '') + '" draggable="false">';
};
window.esrbCorner = function (title) {
  var r = (window.LIVE && window.LIVE.esrb || {})[title];
  return r ? '<span class="esrb-corner" title="ESRB: ' + r.label + '">' + window.esrbIconSvg(r.rating, r.label) + '</span>' : '';
};
window.g6Flame = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><defs><linearGradient id="g6f" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff3d00"/><stop offset="1" stop-color="#ffb300"/></linearGradient></defs><path fill="url(#g6f)" d="M13.5 2c.6 3.4-1 5.3-2.6 7.2C9.3 11 8 12.6 8 15c0 3.3 2.2 6 5 6s5-2.4 5-5.6c0-2.1-.9-3.7-2-5.1-.3 1.3-.9 2.2-1.8 2.7.4-3.7-.4-7.9-1.7-11z"/></svg>';
` + '</script></head>');
rep('<style>', `<style>
  .esrb-corner{position:absolute;top:auto;bottom:.5rem;right:.5rem;z-index:3;display:block;line-height:0;filter:drop-shadow(0 2px 5px rgba(0,0,0,.65))}
  .esrb-corner svg,.esrb-corner img,.game-cover .esrb-corner img{height:42px!important;width:auto!important;max-width:none;object-fit:contain!important;display:block}
  .tw-feature>.esrb-corner{top:.5rem;bottom:auto;right:.5rem}
  /* nav: the longer site name plus ten links needs the menu button below 1260px */
  .nav-logo{white-space:nowrap;flex-shrink:0}
  @media(max-width:1260px){.nav-links-desktop{display:none!important}.nav-hamburger{display:flex!important}}
  /* single centered footer: source notes, then the "Powered by" link */
  footer{flex-direction:column!important;align-items:center!important;justify-content:center!important;text-align:center;padding-bottom:2rem!important}
  footer .footer-right{align-items:center!important;text-align:center;max-width:880px}
  footer .footer-note{text-align:center!important;max-width:78ch}
  /* only the logo + words are clickable: the full-width row (divider, spacing) is a plain wrapper */
  .powered-bar{display:flex;justify-content:center;align-items:center;padding:2.5rem 1rem 1.5rem;border-top:1px solid var(--muted)}
  a.powered{display:inline-flex!important;width:auto!important;border-top:0!important;padding:.35rem .5rem!important;margin:0!important}
  /* "Powered by Love Thy Nerd": left-to-right fill on hover (logo stays white) */
  a.powered{text-decoration:none;color:#fff}
  a.powered>span{display:inline-block;color:#fff;-webkit-text-fill-color:transparent;background-image:linear-gradient(90deg,var(--wipe) 0%,var(--wipe) 46%,#fff 54%,#fff 100%);background-size:220% 100%;background-position:100% 0;-webkit-background-clip:text;background-clip:text;transition:background-position .28s ease-in}
  a.powered>span:first-child{--wipe:var(--magenta);transition:background-position .38s ease-in .48s}
  a.powered>span:last-child{--wipe:var(--cyan);transition:background-position .5s ease-in 0s}
  a.powered:hover>span:first-child,a.powered:focus-visible>span:first-child{background-position:0 0;transition:background-position .38s ease-out}
  a.powered:hover>span:last-child,a.powered:focus-visible>span:last-child{background-position:0 0;transition:background-position .5s ease-out .36s}
  @media(prefers-reduced-motion:reduce){a.powered>span,a.powered:hover>span,a.powered:focus-visible>span{transition-duration:.01ms!important;transition-delay:0s!important}}
  a.powered:focus-visible{outline:2px solid var(--cyan);outline-offset:4px}
  /* combined-industries equation: equal boxes in a grid, "+" between them, a separator, then the total */
  .combined-equation{display:flex!important;flex-direction:column;align-items:stretch!important;flex:1 1 auto;min-height:0}
  .eq-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));grid-auto-rows:1fr;gap:1.7rem 1.4rem}
  .eq-box{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.3rem;min-height:68px;padding:.7rem .4rem;border:1px solid var(--muted);background:rgba(255,255,255,.02);text-align:center;line-height:1.2}
  .eq-box .eq-name{font-size:.68rem;letter-spacing:.06em;color:var(--sub)}
  .eq-box strong{font-family:'Rajdhani',sans-serif;font-size:1.05rem;color:var(--text)}
  .eq-box:nth-child(3n+1) .eq-name{color:#e040fb}
  .eq-box:nth-child(3n+3) .eq-name{color:#8b9cff}
  .eq-box:not(:last-child)::after{content:'+';position:absolute;top:50%;right:-.7rem;transform:translate(50%,-50%);font-family:'Rajdhani',sans-serif;font-size:1.1rem;color:var(--sub);opacity:.8}
  .eq-sep{height:1px;margin:1.5rem 0 .4rem;background:linear-gradient(90deg,var(--magenta),var(--purple),transparent)}
  .combined-summary{align-items:stretch!important}
  .combined-summary>div:first-child{display:flex;flex-direction:column;min-width:0}
  .eq-sum{flex:1 1 0;min-height:120px;overflow:hidden;display:flex;align-items:center;justify-content:center;font-family:'Rajdhani',sans-serif;font-weight:900}
  .eq-sum strong{display:block;line-height:1;text-align:center;color:var(--text);font-size:clamp(3rem,9vw,5.2rem);white-space:nowrap}
  @media(max-width:800px){
    .eq-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:1.5rem 1.3rem}
    .eq-box:nth-child(3n)::after{display:none}
  }
  /* the card hover effect (zoom + dimming on .game-cover img) must not touch the ESRB icon */
  .game-cover .esrb-corner img,.game-card:hover .game-cover .esrb-corner img,.game-card:hover .esrb-corner img{transform:none!important;filter:none!important;transition:none!important}
  .tw-feature>.esrb-corner svg,.tw-feature>.esrb-corner img{height:42px!important}
  .g6-coverwrap{position:relative;flex-shrink:0;line-height:0}
  .g6-flame,.g6-esrb-corner{display:none}
  .g6-btn-m{display:none}
  @media(max-width:700px){
    .g6-head{display:block!important;max-width:420px;margin:0 auto;border:1px solid var(--muted);background:var(--card);padding:0}
    .g6-coverwrap{display:block;overflow:hidden}
    .g6-coverwrap::after{content:'';position:absolute;left:0;right:0;bottom:0;height:50%;background:linear-gradient(transparent,var(--card));pointer-events:none;z-index:1}
    .g6-head .g6-cover{display:block;width:100%!important;height:auto!important;aspect-ratio:3/4;object-fit:cover;border:0!important;filter:saturate(.7) brightness(.82);transform:scale(1.09)}
    .g6-flame{display:flex;position:absolute;top:.5rem;left:.5rem;z-index:3;width:34px;height:34px;align-items:center;justify-content:center;background:rgba(10,10,25,.74);border-radius:8px;line-height:0}
    .g6-esrb-corner{display:block}
    .g6-hmain{padding:.3rem 1.3rem 1.5rem;text-align:center}
    .g6-hmain p{margin-left:auto;margin-right:auto;line-height:1.7}
    .g6-hmain .g6-btn-m{display:block;margin:1.1rem auto 0}
    .g6-hmain .demo-title{font-size:2rem;text-align:center!important}
    .g6-titlerow{justify-content:center!important;text-align:center}
    .g6-esrb-col{display:none!important}
    .g6-btn-m{display:inline-block;margin-top:1.1rem}
  }`);

h = h.replace(/(loading="lazy">)(\s*<\/div>\s*<div class="game-card-info">)/, '$1${window.esrbCorner(g.title)}$2');

// 10. footer: drop the left-hand logo block; its notes move into the single centered footer
h = h.replace(/(<footer>\s*)<div style="display:flex;align-items:center;gap:1\.25rem;">[\s\S]*?<\/div>\s*<\/div>\s*(?=<div class="footer-right">)/, '$1');
if (/class="footer-logo"/.test(h.slice(h.indexOf('<footer>'), h.indexOf('</footer>')))) throw new Error('footer logo block still present');

// 11. Box office: #1 film as a full-width feature (logo + textless art), the other nine in a 3x3 grid (2 columns on mobile)
rep('</head>', '<script>' + String.raw`
window.mvFeature = function (m) {
  var A = (window.LIVE && window.LIVE.filmArt || {})[m.title] || {};
  var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
  var poster = ((window.LIVE && window.LIVE.images) || {})[m.title] || m.tmdb || '';
  var bg = A.backdrop ? 'https://image.tmdb.org/t/p/w1280/' + A.backdrop : poster;
  var logo = A.logo ? '<img class="mv-logo" src="https://image.tmdb.org/t/p/w500/' + A.logo + '" alt="' + esc(m.title) + '" referrerpolicy="no-referrer">' : '<div class="mv-ftitle">' + esc(m.title) + '</div>';
  return '<div class="mv-feature' + (m.nerdy ? ' is-nerdy' : '') + '">' + (m.nerdy ? '<span class="mv-badge">✦ Nerdy</span>' : '') +
    (bg ? '<div class="mv-bg' + (A.backdrop ? '' : ' mv-bg-poster') + '" style="background-image:url(' + "'" + bg + "'" + ')"></div>' : '') +
    '<div class="mv-fbody"><div class="mv-frank">#' + m.rank + ' · HIGHEST-GROSSING FILM OF ALL TIME</div>' + logo +
    '<div class="mv-fmeta">' + m.year + (m.director ? ' · ' + esc(m.director) : '') + '</div>' +
    '<div class="mv-fstats"><div><b>' + esc(m.global) + '</b><span>Global</span></div><div><b>' + esc(m.domestic) + '</b><span>U.S. Domestic</span></div></div></div></div>';
};
` + '</script></head>');
rep('<div class="movie-grid" id="movie-grid"></div>', '<div id="movie-feature"></div><div class="movie-grid" id="movie-grid"></div>');
rep('movies.forEach((m, i) => {', "document.getElementById('movie-feature').innerHTML = window.mvFeature(movies[0]);\nmovies.slice(1).forEach((m, i0) => { const i = i0 + 1;");
rep('<style>', `<style>
  .mv-feature{position:relative;overflow:hidden;background:var(--card);border:1px solid var(--muted);min-height:340px;display:flex;align-items:center;padding:2.4rem;margin-bottom:1rem}
  .mv-feature.is-nerdy{border-color:var(--magenta);box-shadow:0 0 0 1px var(--magenta)}
  .mv-bg{position:absolute;top:0;right:0;bottom:0;left:33.333%;background-size:cover;background-position:center right;-webkit-mask-image:linear-gradient(to right,transparent 0%,#000 45%);mask-image:linear-gradient(to right,transparent 0%,#000 45%)}
  .mv-bg-poster{background-size:contain;background-repeat:no-repeat;background-position:right center}
  .mv-fbody{position:relative;z-index:1;width:40%;max-width:560px;text-align:center}
  .mv-frank{font-family:Rajdhani,sans-serif;font-weight:700;font-size:.95rem;color:var(--sub);letter-spacing:.14em}
  .mv-logo{display:block;max-width:100%;max-height:140px;width:auto;height:auto;margin:.7rem auto .9rem;filter:drop-shadow(0 3px 12px rgba(0,0,0,.65))}
  .mv-ftitle{font-family:Rajdhani,sans-serif;font-weight:700;font-size:clamp(1.8rem,4vw,3rem);line-height:1.05;margin:.5rem 0 .8rem;text-shadow:0 2px 12px rgba(0,0,0,.6)}
  .mv-fmeta{font-size:.78rem;letter-spacing:.1em;text-transform:uppercase;color:var(--sub)}
  .mv-badge{position:absolute;top:.8rem;right:.8rem;z-index:3;font-size:.68rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:.25rem .55rem;border:1px solid var(--magenta);background:rgba(224,64,251,.18);color:var(--magenta);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
  .mv-fstats{display:flex;justify-content:center;text-align:center;gap:2.2rem;margin-top:1.1rem;padding-top:.9rem;border-top:1px solid var(--muted)}
  .mv-fstats b{display:block;font-family:Rajdhani,sans-serif;font-size:clamp(1.6rem,3.2vw,2.4rem);line-height:1;color:var(--cyan)}
  .mv-fstats span{font-size:.6rem;letter-spacing:.14em;text-transform:uppercase;color:var(--sub)}
  #movie-grid.movie-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important}
  /* phone AND tablet: stacked feature card (image on top, no fade), everything centered */
  @media(max-width:1024px){
    .mv-feature{flex-direction:column;align-items:stretch;padding:0;min-height:0}
    .mv-bg{position:static;height:clamp(210px,40vw,380px);-webkit-mask-image:none;mask-image:none;background-position:center center}
    .mv-fbody{width:auto;max-width:none;padding:1.4rem 1.6rem 1.8rem;text-align:center}
    .mv-logo{margin-left:auto;margin-right:auto}
    .mv-feature .mv-logo[style]{height:auto!important;max-height:230px!important}
    .mv-fstats{justify-content:center;gap:2.4rem}
    .mv-fstats>div{text-align:center}
  }
  @media(max-width:700px){
    #movie-grid.movie-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}
  }`);
h = h.replace('<span id="bo-updated">live</span>', () => '<span id="bo-updated">live</span> · Artwork: The Movie Database (TMDB), not endorsed or certified by TMDB');

// 12. Game sections: #1 as a full-width feature (logo + textless art), nine cards in a 3x3 grid (2 columns on phones)
rep('<p class="section-label">// Top 10 Best-Selling Games of 2023</p>', '<p class="section-label sub">// Top 10 Best-Selling Games of 2023</p>');
rep('</head>', '<script>' + String.raw`
window.featureCard = function (o) {
  var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
  var logo = o.logo ? '<img class="mv-logo"' + (o.logoMax ? ' style="height:' + o.logoMax + 'px;object-fit:contain"' : '') + ' src="' + o.logo + '" alt="' + esc(o.title) + '" referrerpolicy="no-referrer">' : '<div class="mv-ftitle">' + esc(o.title) + '</div>';
  var stats = (o.stats || []).map(function (x) { return '<div><b>' + x.v + '</b><span>' + esc(x.l) + '</span></div>'; }).join('');
  return '<div class="mv-feature mv-gfeat' + (o.accent ? ' is-nerdy' : '') + '">' +
    (o.bg ? '<div class="mv-bg' + (o.bgPoster ? ' mv-bg-poster' : '') + '" style="background-image:url(' + "'" + o.bg + "'" + ')' + (o.bgPos ? ';background-position:' + o.bgPos : '') + (o.bgLeft ? ';left:' + o.bgLeft : '') + '"></div>' : '') +
    (o.esrbTitle && window.esrbCorner ? window.esrbCorner(o.esrbTitle) : '') +
    (o.twitchLogo ? '<img class="tw-corner" src="assets/twitch-glitch.svg?v=' + (window.BUILD_V || '') + '" alt="Twitch">' : '') +
    '<div class="mv-fbody"><div class="mv-frank">' + esc(o.label) + '</div>' + logo +
    (o.meta ? '<div class="mv-fmeta">' + o.meta + '</div>' : '') + (stats ? '<div class="mv-fstats">' + stats + '</div>' : '') + '</div></div>';
};
window.gameFeature = function (g, label) {
  var A = (window.LIVE && window.LIVE.gameArt || {})[g.title] || {}, pic = ((window.LIVE && window.LIVE.images) || {})[g.title] || '';
  var vq = function (p) { return /^https?:/.test(p) ? p : p + '?v=' + (window.BUILD_V || ''); };
  return window.featureCard({ label: label, title: g.title, logo: A.logo ? vq(A.logo) : '', logoMax: A.logoMax, bgPos: A.heroPos, bg: A.hero ? vq(A.hero) : pic, bgLeft: A.heroLeft, bgPoster: !A.hero, accent: /grand theft auto vi/i.test(g.title), esrbTitle: g.title,
    meta: g.year + ' · ' + g.studio, stats: [{ v: g.globalSales, l: 'Rank' }, { v: g.usSales, l: 'Last month' }] });
};
` + '</script></head>');
rep('<style>', `<style>
  #game-grid.game-grid,#monthly-grid.game-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important}
  @media(max-width:700px){#game-grid.game-grid,#monthly-grid.game-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
  @media(min-width:1025px){.mv-gfeat .mv-bg{width:84%!important;-webkit-mask-image:linear-gradient(to right,transparent 0%,#000 14%);mask-image:linear-gradient(to right,transparent 0%,#000 14%)}.mv-gfeat.is-nerdy .mv-bg{left:33.333%!important}}
  /* desktop/tablet: box art is exactly as tall as the title + details beside it (3:4, scales with the text block) */
  @media(min-width:701px){
    .g6-head{align-items:stretch!important}
    .g6-coverwrap{align-self:stretch!important;flex:0 0 auto!important;position:relative;min-width:120px}
    .g6-head .g6-cover{position:absolute!important;inset:0;width:100%!important;height:100%!important;aspect-ratio:auto!important;object-fit:cover}
  }
  #compare-chart,#compare .compare-callout,#compare .combined-summary{display:none!important}
  .cx{display:grid;gap:1.4rem;margin:2rem 0}
  .cx-panel{background:var(--card);border:1px solid var(--muted);padding:1.6rem;position:relative;overflow:hidden}
  .cx-panel:before{content:'';position:absolute;inset:0 0 auto 0;height:3px;background:var(--grad)}
  .cx-h{font-family:'Rajdhani',sans-serif;font-weight:700;font-size:1.1rem;letter-spacing:.12em;text-transform:uppercase;color:var(--cyan);margin-bottom:1.2rem}
  .cx-row{display:grid;grid-template-columns:13rem minmax(0,1fr) 5.5rem;gap:1rem;align-items:center;margin:.7rem 0}
  .cx-row .cl{font-weight:600;color:#fff;font-size:.9rem;line-height:1.3}.cx-row small,.cx-lrow small{display:block;font-weight:400;font-size:.65rem;color:var(--sub);margin-top:.15rem;line-height:1.4}
  .cx-row .ct{height:34px;background:rgba(255,255,255,.06)}
  .cx-fill{height:100%;width:100%;background:var(--grad)}
  .cx-stack{height:100%;display:flex}.cx-seg{height:100%;display:block;border-right:2px solid var(--card)}
  .cx-row .cv{font-family:'Rajdhani',sans-serif;font-weight:700;font-size:1.5rem;text-align:right;color:#fff}.cx-row .cv.g{color:var(--magenta)}
  .cx-legend{display:flex;flex-wrap:wrap;gap:.5rem 1.2rem;margin:1.1rem 0 0;padding-top:1rem;border-top:1px solid rgba(255,255,255,.08)}
  .cx-chip{font-size:.68rem;letter-spacing:.06em;color:var(--sub)}.cx-chip i{display:inline-block;width:10px;height:10px;margin-right:.4rem;vertical-align:-1px}.cx-chip b{color:#fff;font-weight:600}
  .cx-verdict{display:flex;align-items:center;gap:1.2rem;margin-top:1.3rem;padding:1rem 1.2rem;background:rgba(224,64,251,.08);border:1px solid rgba(224,64,251,.3)}
  .cx-verdict .vbig{font-family:'Rajdhani',sans-serif;font-weight:700;font-size:clamp(2rem,4vw,3rem);line-height:1;background:var(--grad);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;flex-shrink:0}
  .cx-verdict .vtx{font-size:.85rem;line-height:1.5;color:#e6e0fb}
  .cx-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem}
  .cx-tile{background:var(--card);border:1px solid var(--muted);padding:1.2rem 1.2rem 1.1rem;text-align:center}
  .cx-tile .tn{font-family:'Rajdhani',sans-serif;font-weight:700;font-size:clamp(2.2rem,4vw,3.2rem);line-height:1;background:var(--grad);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
  .cx-tile .tl{font-size:.7rem;letter-spacing:.1em;text-transform:uppercase;color:#fff;margin:.6rem 0 .3rem;line-height:1.4}.cx-tile .ts{font-size:.68rem;color:var(--sub)}
  .cx-board{display:grid;gap:.55rem}
  .cx-lrow{display:grid;grid-template-columns:2rem minmax(0,15rem) minmax(0,1fr) 6.5rem;gap:1rem;align-items:center;padding:.5rem 0;border-bottom:1px solid rgba(255,255,255,.06)}
  .cx-lrow .rk{font-family:'Rajdhani',sans-serif;font-weight:700;font-size:1.2rem;color:var(--sub);text-align:center}
  .cx-lrow .nm{font-size:.82rem;font-weight:600;color:#e6e0fb;line-height:1.3}.cx-lrow.g .nm{color:var(--magenta)}.cx-lrow.s .nm{color:var(--cyan)}
  .cx-lrow .bar{height:14px;background:rgba(255,255,255,.06)}.cx-lrow .fl{height:100%;background:var(--muted)}
  .cx-lrow.g .fl{background:var(--grad)}.cx-lrow.s .fl{background:repeating-linear-gradient(135deg,#1c6f8a 0 6px,#155a72 6px 12px)}
  .cx-lrow .vl{font-family:'Rajdhani',sans-serif;font-weight:700;font-size:1.2rem;text-align:right;color:#fff}.cx-lrow .vl small{font-family:Inter,sans-serif;font-weight:400}
  .cx-foot{font-size:.7rem;color:var(--sub);line-height:1.6;margin:1.1rem 0 0}
  @media(min-width:701px){.boxoffice-intro .boxoffice-note{justify-self:end;max-width:30rem;width:100%}}
  /* phones: centered card text + data; the first card of each grid spans both columns (1fr) as a banner, the rest sit two per row (2fr) */
  @media(max-width:700px){
    .cx-panel{padding:1.2rem 1rem;text-align:center}
    .cx-row{grid-template-columns:minmax(0,1fr)!important;gap:.4rem!important;text-align:center;margin:1.1rem 0!important}
    .cx-row .cv{text-align:center!important;font-size:1.7rem}
    .cx-legend{justify-content:center}
    .cx-verdict{flex-direction:column;text-align:center;gap:.5rem}
    .cx-tiles{grid-template-columns:repeat(2,minmax(0,1fr))!important}
    .cx-lrow{grid-template-columns:1.6rem minmax(0,1fr) auto!important;grid-template-areas:'rk nm vl' 'bar bar bar'!important;gap:.4rem .7rem!important;text-align:left}
    .cx-lrow .rk{grid-area:rk}.cx-lrow .nm{grid-area:nm;text-align:left}.cx-lrow .vl{grid-area:vl}.cx-lrow .bar{grid-area:bar}
    .g6-story{grid-template-columns:minmax(0,1fr)!important;gap:2rem!important}
    .g6-story h3{text-align:center!important}
    .g6-facts{grid-template-columns:minmax(0,1fr)!important}
    .g6-fact{text-align:center!important}.g6-fact:before{display:none!important}
    .g6-tl{padding-left:0!important}.g6-tl:before{left:50%!important;margin-left:-1px}
    .g6-ti{text-align:center!important;padding-top:1.4rem!important;margin-bottom:1.4rem!important}
    .g6-ti:before{left:50%!important;top:0!important;margin-left:-6px}
    .g6-ti>div{position:relative;background:#1b1631;display:block}
    .g6-thead{grid-template-columns:repeat(2,minmax(0,1fr));gap:.8rem}
    .g6-track{padding:1.2rem 1rem .8rem;text-align:center}
    .g6-big,.g6-bigl{text-align:center}
    .g6-bigl{letter-spacing:.06em;font-size:.6rem}
    .g6-thead{text-align:center}
    .g6-ms .l{text-align:center}
    .g6-msr{grid-template-columns:minmax(0,1fr)!important;grid-template-areas:'d' 's' 'l' 'nn'!important;justify-items:center;gap:.4rem .8rem;text-align:center!important;padding:1rem 0!important}
    .g6-msr .d{grid-area:d;align-self:center;color:var(--cyan);white-space:nowrap}.g6-msr .l{grid-area:l}.g6-msr .nn{grid-area:nn;justify-content:center;gap:1.6rem}.g6-msr .s{grid-area:s;text-align:center!important}
    .g6-msr .n{min-width:0!important;font-size:1.3rem;text-align:center!important}.g6-msr.h{display:none}
    .g6-msr .s a{display:block;margin-top:.3rem}
    .g6-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}
    .g6-grid>.g6-card:first-child{grid-column:1/-1}
    /* every info panel: centered text */
    .stat-card,.hero-stat,.sentiment-card,.g6-card,.faith-panel,.eq-box,.platform-card,.job-state,.g6-note,.spend-strip>*{text-align:center!important}
    .hero-stat,.stat-card,.sentiment-card,.faith-panel,.eq-box{align-items:center!important}
    .platform-cards-grid .desc>div[style*="space-between"]{justify-content:center!important;gap:.8rem}
    .game-card-info,.movie-info{text-align:center!important}
    .game-card-info .game-genre-tag{align-self:center}
    .game-card-gross-item,.movie-gross-item{justify-content:center!important;gap:.6rem}
    .game-grid>.game-card:first-child,.tw-row>.game-card:first-child,.movie-grid>.movie-card:first-child{grid-column:1/-1}
    .game-grid>.game-card:first-child .game-cover,.tw-row>.game-card:first-child .game-cover{aspect-ratio:auto!important;height:200px}
    .movie-grid>.movie-card:first-child .movie-poster{aspect-ratio:auto!important;height:240px}
    .game-grid>.game-card:first-child .game-cover>img:not(.esrb-corner img),.tw-row>.game-card:first-child .game-cover>img,.movie-grid>.movie-card:first-child .movie-poster>img{object-fit:cover;object-position:center 20%}
  }
  .mv-feature>.esrb-corner{top:.5rem;bottom:auto;right:.5rem}
  .mv-feature>.tw-corner{position:absolute;top:.5rem;left:.5rem;z-index:3;height:42px;width:auto;display:block;filter:drop-shadow(0 2px 5px rgba(0,0,0,.65))}
  .mv-feature>.esrb-corner img,.mv-feature>.esrb-corner svg{height:42px!important}
  #game-feature,#monthly-feature{margin-top:2rem}
  #game-feature .mv-feature,#monthly-feature .mv-feature{margin-bottom:1rem}`);

// 9. build stamp
const BUILD = new Date().toISOString();
h = h.split('NERD CULTURE STATS // 2024').join('Current Video Game Stats').split('Nerd Culture Stats // 2024').join('Current Video Game Stats');
h = h.replace('</head>', () => '<link rel="icon" type="image/svg+xml" href="assets/favicon.svg?v=' + BUILD.replace(/\D/g, '') + '"><link rel="alternate icon" type="image/png" sizes="32x32" href="assets/favicon-32.png?v=' + BUILD.replace(/\D/g, '') + '"><meta name="application-name" content="Current Video Game Stats"><meta name="apple-mobile-web-app-title" content="Current Video Game Stats"></head>');
// 13. Link-preview (Open Graph / Twitter) card
{
  const U = 'https://stats.lovethynerd.com/', T = 'Stats make stories better', D = 'Up-to-date video game stats: the numbers behind the games, the players and the culture. Dug up by Love Thy Nerd.';
  h = h.replace('</head>', () => '<meta name="description" content="' + D + '"><link rel="canonical" href="' + U + '">' +
    '<meta property="og:type" content="website"><meta property="og:site_name" content="Love Thy Nerd"><meta property="og:url" content="' + U + '">' +
    '<meta property="og:title" content="' + T + '"><meta property="og:description" content="' + D + '">' +
    '<meta property="og:image" content="' + U + 'assets/social-share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="675"><meta property="og:image:alt" content="Stats make stories better. Powered by Love Thy Nerd.">' +
    '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + T + '"><meta name="twitter:description" content="' + D + '"><meta name="twitter:image" content="' + U + 'assets/social-share.jpg"></head>');
}
h = h.replace('</head>', () => '<meta name="build" content="' + BUILD + '"><script>window.BUILD_V="' + BUILD.replace(/\D/g, '') + '";console.info("stats build ' + BUILD + '");</script></head>');
fs.writeFileSync(new URL('./index.html', import.meta.url), h);
console.log('built', h.length);
