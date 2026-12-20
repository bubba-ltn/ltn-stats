// Cloudflare Worker + Durable Object: a tiny relay that keeps the Bible study deck and the phone's presenter screen on the same slide.
// Each pairing code ("room") is its own Durable Object. Clients connect with a WebSocket and send only
//   {"t":"goto","i":<slide number starting at 0>}   or   {"t":"hello"}
// Nothing else is accepted, stored or forwarded. No accounts, no logs, no personal data.

const ROOM_RE = /^[a-z0-9]{6,32}$/;
const MAX_SOCKETS = 8;      // phones/decks per room
const MAX_MSGS = 30;        // per socket per 5 seconds

export class Room {
  constructor(state) { this.state = state; }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    if (this.state.getWebSockets().length >= MAX_SOCKETS) return new Response('Room is full', { status: 429 });
    const [client, server] = Object.values(new WebSocketPair());
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ n: 0, w: Date.now() });
    const i = await this.state.storage.get('i');
    if (typeof i === 'number') server.send(JSON.stringify({ t: 'state', i }));
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > 200) return;
    const now = Date.now();
    let a = ws.deserializeAttachment() || { n: 0, w: now };
    if (now - a.w > 5000) a = { n: 0, w: now };
    a.n++; ws.serializeAttachment(a);
    if (a.n > MAX_MSGS) return;
    let m; try { m = JSON.parse(msg); } catch { return; }
    if (!m || typeof m !== 'object') return;
    let out;
    if (m.t === 'goto') {
      if (!Number.isInteger(m.i) || m.i < 0 || m.i > 499) return;
      await this.state.storage.put('i', m.i);
      out = { t: 'goto', i: m.i };
    } else if (m.t === 'hello') {
      out = { t: 'hello' };
    } else return;
    const text = JSON.stringify(out);
    for (const s of this.state.getWebSockets()) if (s !== ws) { try { s.send(text); } catch {} }
  }

  webSocketClose(ws, code) { try { ws.close(code === 1005 ? 1000 : code, 'bye'); } catch {} }
  webSocketError() {}
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/ws\/([a-z0-9]{6,32})$/);
    if (!m || !ROOM_RE.test(m[1])) return new Response('Not found', { status: 404 });
    const allowed = (env.ALLOWED_ORIGIN || 'https://stats.lovethynerd.com').split(',').map(s => s.trim());
    const origin = request.headers.get('Origin');
    if (!origin || !allowed.includes(origin)) return new Response('Forbidden', { status: 403 });
    return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(request);
  },
};
