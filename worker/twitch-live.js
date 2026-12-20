// Cloudflare Worker: returns the live Twitch viewer count for one game category, using the OFFICIAL Twitch Helix API.
// Secrets (set in Cloudflare, never in this file): TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET
// Optional variables: GAME_NAME (default "Grand Theft Auto VI"), ALLOWED_ORIGIN (default https://stats.lovethynerd.com)
// The answer is cached for 60 seconds, so Twitch is called at most about once a minute however many people view the slide.

const NON_GAME = new Set(['just chatting','irl','music','music & djs','art','sports','special events','slots','virtual casino','casino','gambling','always on','talk shows & podcasts','asmr','pools, hot tubs, and beaches','politics','science & technology','software and game development','food & drink','travel & outdoors','fitness & health','makers & crafting','beauty & body art','animals, aquariums, and zoos','just sleeping','watch parties','shopping','games + demos','crypto','dj']);
const MAX_PAGES = 44; // free Workers allow 50 outgoing requests per run: 2 lookups + token + pages. Channels past the first ~4,400 hold only a sliver of viewers.

let token = null, tokenExp = 0; // reused while this Worker instance stays warm

async function getToken(env) {
  if (token && Date.now() < tokenExp) return token;
  const r = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.TWITCH_CLIENT_ID, client_secret: env.TWITCH_CLIENT_SECRET, grant_type: 'client_credentials' }),
  });
  if (!r.ok) throw new Error('token ' + r.status);
  const j = await r.json();
  token = j.access_token; tokenExp = Date.now() + (j.expires_in - 300) * 1000;
  return token;
}

async function compute(env) {
  const H = { 'Client-Id': env.TWITCH_CLIENT_ID, Authorization: 'Bearer ' + (await getToken(env)) };
  const api = async p => { const r = await fetch('https://api.twitch.tv/helix/' + p, { headers: H }); if (!r.ok) throw new Error(p.split('?')[0] + ' ' + r.status); return r.json(); };
  const name = env.GAME_NAME || 'Grand Theft Auto VI';
  const game = (await api('games?name=' + encodeURIComponent(name))).data[0];
  if (!game) throw new Error('game not found');
  const top = (await api('games/top?first=100')).data.filter(g => !NON_GAME.has(g.name.toLowerCase()));
  const idx = top.findIndex(g => g.id === game.id);
  let viewers = 0, channels = 0, cursor = '', pages = 0;
  do {
    const j = await api('streams?first=100&game_id=' + game.id + (cursor ? '&after=' + cursor : ''));
    channels += j.data.length; viewers += j.data.reduce((a, s) => a + s.viewer_count, 0);
    cursor = j.pagination && j.pagination.cursor; pages++;
  } while (cursor && pages < MAX_PAGES);
  return { game: game.name, viewers, channels, rank: idx >= 0 ? idx + 1 : null, approx: !!cursor, asOf: new Date().toISOString() };
}

export default {
  async fetch(request, env, ctx) {
    const origin = env.ALLOWED_ORIGIN || 'https://stats.lovethynerd.com';
    const cors = { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'GET', 'X-Content-Type-Options': 'nosniff' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: cors });
    const cache = caches.default, key = new Request('https://twitch-live.cache/v1');
    const hit = await cache.match(key);
    if (hit) { const r = new Response(hit.body, hit); Object.entries(cors).forEach(([k, v]) => r.headers.set(k, v)); return r; }
    try {
      const body = JSON.stringify(await compute(env));
      const res = new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' } });
      ctx.waitUntil(cache.put(key, res.clone()));
      Object.entries(cors).forEach(([k, v]) => res.headers.set(k, v));
      return res;
    } catch (e) {
      return new Response(JSON.stringify({ error: 'unavailable' }), { status: 502, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    }
  },
};
