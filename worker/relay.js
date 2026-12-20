// Cloudflare Worker + D1: a tiny relay that keeps the Bible study deck and the phone's presenter screen on the same slide.
// Each pairing code ("room") is one row holding the current slide number. Pages poll about once a second.
//   GET  /r/<room>         -> {"i":3,"s":"sender","t":<ms>,"ph":<ms>}   (current slide, who set it, when; last phone check-in)
//   POST /r/<room>         body {"i":3,"s":"sender"}                    set the current slide
//   POST /r/<room>/hello   body {}                                      the phone checks in (so the deck can show "connected")
// Nothing else is accepted or stored. No accounts, no logs, no personal data.
// Needs one D1 database bound as DB with:  CREATE TABLE rooms (id TEXT PRIMARY KEY, i INTEGER NOT NULL DEFAULT 0, s TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL DEFAULT 0, ph INTEGER NOT NULL DEFAULT 0, u INTEGER NOT NULL DEFAULT 0);

const json = (o, status, h) => new Response(JSON.stringify(o), { status: status || 200, headers: { ...h, 'Content-Type': 'application/json' } });

export default {
  async fetch(request, env, ctx) {
    const allowed = (env.ALLOWED_ORIGIN || 'https://stats.lovethynerd.com').split(',').map(s => s.trim());
    const origin = request.headers.get('Origin');
    const cors = {
      'Access-Control-Allow-Origin': origin && allowed.includes(origin) ? origin : allowed[0],
      'Vary': 'Origin', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '600', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const m = new URL(request.url).pathname.match(/^\/r\/([a-z0-9]{6,32})(\/hello)?$/);
    if (!m) return json({ error: 'not found' }, 404, cors);
    if (!origin || !allowed.includes(origin)) return json({ error: 'forbidden' }, 403, cors);
    const room = m[1], now = Date.now();

    if (request.method === 'GET') {
      const r = await env.DB.prepare('SELECT i, s, t, ph FROM rooms WHERE id = ?').bind(room).first();
      return json(r || { i: 0, s: '', t: 0, ph: 0 }, 200, cors);
    }
    if (request.method === 'POST') {
      const text = await request.text();
      if (text.length > 200) return json({ error: 'too large' }, 413, cors);
      let b; try { b = JSON.parse(text || '{}'); } catch { return json({ error: 'bad request' }, 400, cors); }
      if (m[2]) {
        await env.DB.prepare('INSERT INTO rooms (id, ph, u) VALUES (?1, ?2, ?2) ON CONFLICT(id) DO UPDATE SET ph = ?2, u = ?2').bind(room, now).run();
      } else {
        if (!b || !Number.isInteger(b.i) || b.i < 0 || b.i > 499 || typeof b.s !== 'string' || !/^[a-z0-9]{4,16}$/.test(b.s)) return json({ error: 'bad request' }, 400, cors);
        await env.DB.prepare('INSERT INTO rooms (id, i, s, t, u) VALUES (?1, ?2, ?3, ?4, ?4) ON CONFLICT(id) DO UPDATE SET i = ?2, s = ?3, t = ?4, u = ?4').bind(room, b.i, b.s, now).run();
      }
      if (Math.random() < 0.01) ctx.waitUntil(env.DB.prepare('DELETE FROM rooms WHERE u < ?').bind(now - 2 * 86400000).run());
      return json({ ok: true }, 200, cors);
    }
    return json({ error: 'method not allowed' }, 405, cors);
  },
};
