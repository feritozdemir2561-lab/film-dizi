/* Nova TV - içerik kütüphanesi: kaynakları yükler, kanalları/filmleri/dizileri düzenler */
var Lib = (function () {
  var data = emptyData();
  var listeners = [];
  var busy = false;

  function emptyData() {
    return { all: [], byId: {}, live: [], movie: [], series: [], seriesById: {},
      groups: { live: [], movie: [], series: [] }, epgUrls: [] };
  }

  function onUpdate(fn) { listeners.push(fn); }
  function emit(ev) { listeners.forEach(function (fn) { try { fn(ev); } catch (e) { console.error(e); } }); }

  function urlsOf(src) {
    if (src.type === 'github') return (src.gh.paths || []).map(function (p) { return GH.rawUrl(src.gh.owner, src.gh.repo, src.gh.branch, p); });
    return [src.url];
  }

  function download(src) {
    var headers = {};
    return Promise.all(urlsOf(src).map(function (u) {
      return U.fetchText(u, { headers: headers }).catch(function (e) { return { error: e.message, url: u }; });
    })).then(function (texts) {
      var good = texts.filter(function (x) { return typeof x === 'string'; });
      if (!good.length) throw new Error(texts[0] && texts[0].error || t('err.network'));
      if (!good.some(M3U.looksLikeM3U)) throw new Error(t('err.notm3u'));
      var rec = { ts: Date.now(), texts: good };
      Cache.put(src.id, rec);
      return rec;
    });
  }

  function isStale(rec) {
    var h = S.get('adv.refresh');
    return !rec || (h > 0 && Date.now() - rec.ts > h * 3600e3);
  }

  // Tüm etkin kaynakları yükle. force=true: önbelleği yok say, yeniden indir.
  var running = null;
  function load(force, onlyId) {
    if (busy) return running.then(function () { return load(force, onlyId); });
    busy = true; emit({ type: 'loading' });
    var srcs = Store.sources().filter(function (s) { return s.enabled; });
    var stale = [];
    running = Promise.all(srcs.map(function (src) {
      return Cache.get(src.id).then(function (rec) {
        var need = force && (!onlyId || onlyId === src.id);
        if (rec && !need) { if (isStale(rec)) stale.push(src); return { src: src, rec: rec }; }
        return download(src).then(function (r) {
          Store.updateSource(src.id, { updated: r.ts, error: '' });
          return { src: src, rec: r };
        }, function (e) {
          Store.updateSource(src.id, { error: e.message });
          return { src: src, rec: rec, error: e.message };
        });
      });
    })).then(function (res) {
      build(res);
      busy = false;
      emit({ type: 'ready', errors: res.filter(function (r) { return r.error; }) });
      // Eskimiş listeleri arka planda yenile
      if (stale.length) setTimeout(function () { backgroundRefresh(stale); }, 4000);
    }).catch(function (e) { busy = false; console.error(e); emit({ type: 'ready', errors: [{ error: e.message }] }); });
    return running;
  }

  function backgroundRefresh(list) {
    Promise.all(list.map(function (s) { return download(s).then(function (r) { Store.updateSource(s.id, { updated: r.ts, error: '' }); }, function () {}); }))
      .then(function () { load(false); });
  }

  function build(results) {
    var d = emptyData(), seen = {}, gmap = { live: {}, movie: {}, series: {} }, smap = {};
    var hideAdult = S.get('parent.hideAdult');
    results.forEach(function (r) {
      if (!r.rec) return;
      var count = 0;
      r.rec.texts.forEach(function (txt) {
        var p = M3U.parse(txt, r.src);
        if (p.epg && d.epgUrls.indexOf(p.epg) < 0) d.epgUrls.push(p.epg);
        p.items.forEach(function (it) {
          if (seen[it.id]) return;
          seen[it.id] = 1; count++;
          d.byId[it.id] = it;
          if (hideAdult && it.adult) return;
          d.all.push(it);
          if (it.type === 'series') {
            var sk = U.norm(it.se.show) + '|' + r.src.id;
            var sr = smap[sk];
            if (!sr) {
              sr = smap[sk] = { id: 's' + U.hash(sk), name: it.se.show, logo: it.logo, group: it.group, type: 'show', eps: [], src: r.src.id };
              d.series.push(sr); d.seriesById[sr.id] = sr;
              addGroup(gmap.series, d.groups.series, it.group, sr);
            }
            if (!sr.logo && it.logo) sr.logo = it.logo;
            it.seriesId = sr.id;
            sr.eps.push(it);
          } else {
            d[it.type].push(it);
            addGroup(gmap[it.type], d.groups[it.type], it.group, it);
          }
        });
      });
      Store.updateSource(r.src.id, { count: count });
    });
    d.live.forEach(function (it, i) { it.num = i + 1; });
    d.series.forEach(finishSeries);
    var manual = S.get('adv.epgUrl');
    if (manual) d.epgUrls.unshift(manual);
    data = d;
    EPG.load(d.epgUrls.slice(0, 3)).then(function () { emit({ type: 'epg' }); });
  }

  function addGroup(map, arr, name, it) {
    var g = map[name];
    if (!g) { g = map[name] = { name: name, items: [] }; arr.push(g); }
    g.items.push(it);
  }

  function finishSeries(sr) {
    var seasons = {};
    sr.eps.forEach(function (e) { (seasons[e.se.s] = seasons[e.se.s] || []).push(e); });
    sr.seasons = Object.keys(seasons).map(Number).sort(function (a, b) { return a - b; }).map(function (n) {
      return { n: n, eps: seasons[n].sort(function (a, b) { return a.se.e - b.se.e; }) };
    });
    sr.count = sr.eps.length;
  }

  // Bir bölümden sonraki bölümü bul
  function nextEpisode(ep) {
    var sr = data.seriesById[ep.seriesId]; if (!sr) return null;
    var flat = []; sr.seasons.forEach(function (s) { flat = flat.concat(s.eps); });
    var i = flat.findIndex(function (e) { return e.id === ep.id; });
    return i >= 0 ? flat[i + 1] || null : null;
  }

  function search(q, limit) {
    q = U.norm(q).trim(); if (!q) return [];
    var words = q.split(/\s+/), out = [];
    function match(name) { var n = U.norm(name); return words.every(function (w) { return n.indexOf(w) >= 0; }); }
    data.series.forEach(function (s) { if (match(s.name)) out.push(s); });
    data.movie.forEach(function (m) { if (out.length < 600 && match(m.name)) out.push(m); });
    data.live.forEach(function (c) { if (out.length < 900 && match(c.name)) out.push(c); });
    return out.slice(0, limit || 600);
  }

  // Favori/geçmiş anlık görüntülerini güncel öğelerle eşleştir
  function resolve(snapItem) { return data.byId[snapItem.id] || snapItem; }

  return {
    load: load, onUpdate: onUpdate, search: search, nextEpisode: nextEpisode, resolve: resolve,
    get: function () { return data; }, busy: function () { return busy; },
    series: function (id) { return data.seriesById[id]; },
    byNum: function (n) { return data.live[n - 1]; }
  };
})();
