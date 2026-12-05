/* Nova TV - XMLTV yayın akışı (EPG) */
var EPG = (function () {
  var progs = {};     // kanalId -> [{s, e, t, d}]
  var names = {};     // normalize ad -> kanalId
  var loaded = {}, loading = null, status = '';

  function key(s) { return U.norm(s).replace(/[^a-z0-9]/g, ''); }

  function parseTime(s) {
    // 20261205140000 +0300
    var m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?\s*([+\-]\d{4})?/.exec(s || '');
    if (!m) return 0;
    var ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
    if (m[7]) { var sg = m[7][0] === '-' ? -1 : 1; ms -= sg * (+m[7].slice(1, 3) * 60 + +m[7].slice(3, 5)) * 60000; }
    return ms;
  }

  function decode(s) {
    return String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'");
  }

  function gunzip(buf) {
    var b = new Uint8Array(buf);
    if (!(b[0] === 0x1f && b[1] === 0x8b)) return Promise.resolve(new TextDecoder('utf-8').decode(b));
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error(t('epg.nogz')));
    var ds = new DecompressionStream('gzip');
    var stream = new Blob([b]).stream().pipeThrough(ds);
    return new Response(stream).text();
  }

  function ingest(xml) {
    var now = Date.now(), from = now - 6 * 3600e3, to = now + 30 * 3600e3;
    var reCh = /<channel\s+id="([^"]+)"[^>]*>([\s\S]*?)<\/channel>/g, m;
    while ((m = reCh.exec(xml))) {
      var id = decode(m[1]); var dn = /<display-name[^>]*>([\s\S]*?)<\/display-name>/g, d;
      names[key(id)] = id;
      while ((d = dn.exec(m[2]))) names[key(decode(d[1]))] = id;
    }
    var reP = /<programme\s+([^>]*)>([\s\S]*?)<\/programme>/g, n = 0;
    while ((m = reP.exec(xml))) {
      var at = m[1];
      var st = parseTime((/start="([^"]+)"/.exec(at) || [])[1]);
      var en = parseTime((/stop="([^"]+)"/.exec(at) || [])[1]);
      if (en < from || st > to) continue;
      var ch = decode((/channel="([^"]+)"/.exec(at) || [])[1]);
      var ti = /<title[^>]*>([\s\S]*?)<\/title>/.exec(m[2]);
      var de = /<desc[^>]*>([\s\S]*?)<\/desc>/.exec(m[2]);
      (progs[ch] = progs[ch] || []).push({ s: st, e: en, t: decode(ti ? ti[1] : ''), d: decode(de ? de[1] : '').slice(0, 400) });
      n++;
    }
    for (var c in progs) progs[c].sort(function (a, b) { return a.s - b.s; });
    return n;
  }

  function load(urls) {
    if (!S.get('adv.epg')) return Promise.resolve();
    urls = urls.filter(function (u) { return u && !loaded[u]; });
    if (!urls.length) return Promise.resolve();
    var chain = Promise.resolve();
    urls.forEach(function (u) {
      chain = chain.then(function () {
        status = 'loading';
        return U.fetchBuffer(u, 90000).then(gunzip).then(function (xml) {
          var n = ingest(xml); loaded[u] = n; status = 'ok';
        }).catch(function (e) { status = e.message; loaded[u] = -1; });
      });
    });
    loading = chain;
    return chain;
  }

  function find(it) {
    if (!it) return null;
    var id = it.tvgId && progs[it.tvgId] ? it.tvgId : null;
    if (!id) id = names[key(it.tvgId)] || names[key(it.tvgName)] || names[key(it.name)] ||
      names[key(String(it.name).replace(/\b(hd|fhd|uhd|4k|sd|\.tr|tr)\b/gi, ''))];
    return id && progs[id] ? progs[id] : null;
  }

  // Şu anki ve sonraki program
  function nowNext(it) {
    var list = find(it); if (!list) return null;
    var now = Date.now();
    for (var i = 0; i < list.length; i++) {
      if (list[i].s <= now && list[i].e > now) return { now: list[i], next: list[i + 1] || null, list: list.slice(i, i + 8) };
      if (list[i].s > now) return { now: null, next: list[i], list: list.slice(i, i + 8) };
    }
    return null;
  }

  function clear() { progs = {}; names = {}; loaded = {}; }
  function info() { var c = 0, p = 0; for (var k in progs) { c++; p += progs[k].length; } return { channels: c, programmes: p, status: status }; }

  return { load: load, nowNext: nowNext, clear: clear, info: info };
})();
