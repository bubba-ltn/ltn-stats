/* Keeps the deck (index.html) and the presenter screen (presenter.html) on the same slide.
   - Same browser: BroadcastChannel (instant, nothing leaves the device).
   - Phone to another computer: a paired "room" code and your own Cloudflare relay (window.DECK_RELAY, see config.js).
     The relay is checked about once a second and only ever holds a slide number. It is contacted ONLY when a room code
     is set (the presenter taps "Phone" on the deck, or opens a link that carries ?room=...). Without one nothing is sent anywhere. */
(function () {
  var ROOM_RE = /^[a-z0-9]{6,32}$/;
  function DeckSync(o) {
    var id = Math.random().toString(36).slice(2, 10), room = ROOM_RE.test(o.room || '') ? o.room : '';
    var relay = (window.DECK_RELAY || '').replace(/\/+$/, '');
    var bc = null, timer = null, sendT = null, closed = false, first = true, lastT = 0, lastPh = 0, fails = 0, state = '', pending = null;
    try { bc = new BroadcastChannel('ltn-bs-' + (room || 'local')); bc.onmessage = function (e) { recv(e.data); }; } catch (e) {}
    function recv(m) {
      if (!m || typeof m !== 'object' || m.s === id) return;
      if (m.t === 'goto' || m.t === 'state') { if (!(typeof m.i === 'number' && m.i % 1 === 0 && m.i >= 0 && m.i < 500)) return; }
      else if (m.t !== 'hello') return;
      o.onMessage({ t: m.t, i: m.i });
    }
    function status(s) { if (s !== state) { state = s; if (o.onStatus) o.onStatus(s); } }
    var base = relay + '/r/' + room;
    function post(path, body) {
      try { fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) }).catch(function () {}); } catch (e) {}
    }
    function poll() {
      if (closed) return;
      fetch(base, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : Promise.reject(); }).then(function (j) {
        fails = 0; status('online');
        if (first) { first = false; lastT = j.t || 0; lastPh = j.ph || 0; if (j.t && j.s !== id) o.onMessage({ t: 'state', i: j.i }); return; }
        if (j.ph > lastPh) { lastPh = j.ph; o.onMessage({ t: 'hello' }); }
        if (j.t > lastT) { lastT = j.t; if (j.s !== id) o.onMessage({ t: 'goto', i: j.i }); }
      }).catch(function () { fails++; if (fails > 2) status('offline'); }).then(function () {
        if (!closed) timer = setTimeout(poll, document.hidden ? 3000 : (fails ? 2000 : 700));
      });
    }
    this.room = room;
    this.hasRelay = !!relay;
    this.connect = function () {
      if (!room) { status('local'); return; }
      if (!relay) { status('norelay'); return; }
      status('connecting'); poll();
    };
    this.send = function (m) {
      var msg = { t: m.t, i: m.i, s: id };
      if (bc) { try { bc.postMessage(msg); } catch (e) {} }
      if (!room || !relay) return;
      if (m.t === 'goto') { pending = m.i; clearTimeout(sendT); sendT = setTimeout(function () { post('', { i: pending, s: id }); }, 120); }
      else if (m.t === 'hello') post('/hello', {});
    };
    this.close = function () { closed = true; clearTimeout(timer); clearTimeout(sendT); if (bc) bc.close(); };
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
