/* Nova TV - ayarlar ve kalıcı veri */
var S = (function () {
  var DEFAULTS = {
    'video.engine': 'avplay',
    'video.quality': 'auto',
    'video.uhd': 'auto',
    'video.aspect': 'letter',
    'video.buffer': 5,
    'video.retry': 3,
    'video.resume': 'ask',
    'video.autonext': true,
    'video.seekStep': 10,
    'audio.lang': 'auto',
    'audio.volStep': 1,
    'picture.dim': 0,
    'picture.warm': 0,
    'picture.brightness': 100,
    'picture.contrast': 100,
    'picture.saturation': 100,
    'sub.enabled': true,
    'sub.lang': 'auto',
    'sub.size': 'M',
    'sub.color': 'white',
    'sub.bg': 'shadow',
    'sub.pos': 'bottom',
    'ui.lang': 'tr',
    'ui.theme': 'night',
    'ui.accent': 'violet',
    'ui.cards': 'M',
    'ui.anim': true,
    'ui.clock': true,
    'ui.start': 'home',
    'ui.preview': true,
    'ui.osdTimeout': 5,
    'ui.zapKeys': true,
    'ui.numbers': true,
    'parent.pin': '',
    'parent.hideAdult': true,
    'parent.lockSettings': false,
    'adv.ua': '',
    'adv.timeout': 30,
    'adv.refresh': 24,
    'adv.ghToken': '',
    'adv.epg': true,
    'adv.epgUrl': '',
    'adv.remoteList': (typeof NOVA_REMOTE_LIST !== 'undefined' ? NOVA_REMOTE_LIST : '')
  };
  var PREFIX = 'nova.';
  var cache = {};
  var listeners = [];

  function ls(k, v) {
    try {
      if (arguments.length === 1) { var r = localStorage.getItem(PREFIX + k); return r == null ? null : JSON.parse(r); }
      localStorage.setItem(PREFIX + k, JSON.stringify(v));
    } catch (e) { return null; }
  }

  var settings = ls('settings') || {};

  function get(k) { return settings.hasOwnProperty(k) ? settings[k] : DEFAULTS[k]; }
  function set(k, v) {
    settings[k] = v;
    ls('settings', settings);
    listeners.forEach(function (fn) { try { fn(k, v); } catch (e) {} });
  }
  function onChange(fn) { listeners.push(fn); }
  function reset() { settings = {}; ls('settings', settings); listeners.forEach(function (fn) { fn('*'); }); }

  return { get: get, set: set, onChange: onChange, reset: reset, ls: ls, DEFAULTS: DEFAULTS };
})();

/* Liste kaynakları, favoriler, geçmiş */
var Store = (function () {
  var sources = S.ls('sources') || [];
  var favs = S.ls('favs') || {};
  var history = S.ls('history') || [];

  function saveSources() { S.ls('sources', sources); }

  function snap(it) {
    return { id: it.id, name: it.name, url: it.url, logo: it.logo, type: it.type, group: it.group,
      tvgId: it.tvgId, ua: it.ua, ref: it.ref, se: it.se, num: it.num, seriesId: it.seriesId };
  }

  return {
    sources: function () { return sources; },
    addSource: function (src) { src.id = src.id || U.uid(); src.enabled = src.enabled !== false; src.kind = src.kind || 'auto'; sources.push(src); saveSources(); return src; },
    updateSource: function (id, patch) { sources.forEach(function (s) { if (s.id === id) for (var k in patch) s[k] = patch[k]; }); saveSources(); },
    removeSource: function (id) { sources = sources.filter(function (s) { return s.id !== id; }); saveSources(); Cache.del(id); },
    moveSource: function (id, dir) {
      var i = sources.findIndex(function (s) { return s.id === id; }), j = i + dir;
      if (i < 0 || j < 0 || j >= sources.length) return;
      var tmp = sources[i]; sources[i] = sources[j]; sources[j] = tmp; saveSources();
    },

    isFav: function (id) { return !!favs[id]; },
    toggleFav: function (it) {
      if (favs[it.id]) delete favs[it.id]; else favs[it.id] = snap(it);
      S.ls('favs', favs); return !!favs[it.id];
    },
    favs: function (type) { var out = []; for (var k in favs) if (!type || favs[k].type === type) out.push(favs[k]); return out; },

    history: function (type) { return type ? history.filter(function (h) { return h.item.type === type; }) : history; },
    getProgress: function (id) { for (var i = 0; i < history.length; i++) if (history[i].item.id === id) return history[i]; return null; },
    pushHistory: function (it, pos, dur) {
      history = history.filter(function (h) { return h.item.id !== it.id; });
      history.unshift({ item: snap(it), pos: pos || 0, dur: dur || 0, ts: Date.now() });
      if (history.length > 150) history.length = 150;
      S.ls('history', history);
    },
    clearHistory: function () { history = []; S.ls('history', history); },
    clearFavs: function () { favs = {}; S.ls('favs', favs); },

    lastChannel: function (v) { if (arguments.length) S.ls('lastChannel', v); else return S.ls('lastChannel'); }
  };
})();

/* Liste içeriği önbelleği: IndexedDB (yoksa localStorage) */
var Cache = (function () {
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res) {
      try {
        var r = indexedDB.open('novatv', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('cache'); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      if (!d) return fn(null);
      return new Promise(function (res) {
        try {
          var st = d.transaction('cache', mode).objectStore('cache');
          var r = fn(st);
          if (r && 'onsuccess' in r) { r.onsuccess = function () { res(r.result); }; r.onerror = function () { res(null); }; }
          else res(r);
        } catch (e) { res(null); }
      });
    });
  }
  // Android: büyük listeler uygulamanın kendi depolamasına yazılır
  var an = window.NovaAndroid;
  if (an && an.cacheGet) return {
    get: function (k) { try { return Promise.resolve(JSON.parse(an.cacheGet(k) || 'null')); } catch (e) { return Promise.resolve(null); } },
    put: function (k, v) { try { an.cachePut(k, JSON.stringify(v)); } catch (e) {} return Promise.resolve(); },
    del: function (k) { try { an.cacheDel(k); } catch (e) {} return Promise.resolve(); },
    clear: function () { try { an.cacheClear(); } catch (e) {} return Promise.resolve(); }
  };
  return {
    get: function (k) { return tx('readonly', function (st) { return st ? st.get(k) : S.ls('c.' + k); }); },
    put: function (k, v) { return tx('readwrite', function (st) { if (st) return st.put(v, k); S.ls('c.' + k, v); }); },
    del: function (k) { return tx('readwrite', function (st) { if (st) return st.delete(k); try { localStorage.removeItem('nova.c.' + k); } catch (e) {} }); },
    clear: function () { return tx('readwrite', function (st) { if (st) return st.clear(); }); }
  };
})();
