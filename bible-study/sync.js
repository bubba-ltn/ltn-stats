/* Keeps the deck (index.html) and the presenter screen (presenter.html) on the same slide.
   - Same browser: BroadcastChannel (instant, nothing leaves the device).
   - Phone to another computer: a paired "room" code and your own Cloudflare relay (window.DECK_RELAY, see config.js).
     Messages are just a slide number, e.g. {"t":"goto","i":3}. The relay connection opens ONLY when a room code is set
     (the presenter taps "Phone" on the deck, or opens a link that carries ?room=...). Without one nothing is sent anywhere. */
(function () {
  var ROOM_RE = /^[a-z0-9]{6,32}$/;
  function DeckSync(o) {
    var id = Math.random().toString(36).slice(2, 10), room = ROOM_RE.test(o.room || '') ? o.room : '';
    var relay = (window.DECK_RELAY || '').replace(/\/+$/, '');
    var bc = null, ws = null, retry = 0, timer = null, closed = false, queue = [];
    try { bc = new BroadcastChannel('ltn-bs-' + (room || 'local')); bc.onmessage = function (e) { recv(e.data); }; } catch (e) {}
    function recv(m) {
      if (!m || typeof m !== 'object' || m.s === id) return;
      if (m.t === 'goto' || m.t === 'state') { if (!(typeof m.i === 'number' && m.i % 1 === 0 && m.i >= 0 && m.i < 500)) return; }
      else if (m.t !== 'hello') return;
      o.onMessage({ t: m.t, i: m.i });
    }
    function status(s) { if (o.onStatus) o.onStatus(s); }
    this.room = room;
    this.hasRelay = !!relay;
    this.connect = function () {
      if (!room) { status('local'); return; }
      if (!relay) { status('norelay'); return; }
      open();
    };
    var self = this;
    function open() {
      if (closed) return;
      try { ws = new WebSocket(relay + '/ws/' + room); } catch (e) { status('offline'); return; }
      ws.onopen = function () { retry = 0; status('online'); queue.splice(0).forEach(function (t) { try { ws.send(t); } catch (e) {} }); };
      ws.onmessage = function (e) { try { recv(JSON.parse(e.data)); } catch (x) {} };
      ws.onclose = function () { ws = null; if (closed) return; status('offline'); retry = Math.min(retry + 1, 6); timer = setTimeout(open, 600 * retry); };
      ws.onerror = function () {};
    }
    this.send = function (m) {
      m.s = id;
      if (bc) { try { bc.postMessage(m); } catch (e) {} }
      if (!room || !relay) return;
      var t = JSON.stringify({ t: m.t, i: m.i });
      if (ws && ws.readyState === 1) { try { ws.send(t); } catch (e) {} }
      else if (m.t === 'goto') { queue = queue.filter(function (q) { return q.indexOf('"goto"') < 0; }); queue.push(t); }
    };
    this.close = function () { closed = true; clearTimeout(timer); if (ws) try { ws.close(); } catch (e) {} if (bc) bc.close(); };
    status(room ? (relay ? 'connecting' : 'norelay') : 'local');
  }
  DeckSync.validRoom = function (r) { return ROOM_RE.test(r || ''); };
  DeckSync.newRoom = function () {
    var a = new Uint8Array(10), s = '';
    (window.crypto || window.msCrypto).getRandomValues(a);
    for (var i = 0; i < a.length; i++) s += (a[i] % 36).toString(36);
    return s;
  };
  window.DeckSync = DeckSync;
})();
