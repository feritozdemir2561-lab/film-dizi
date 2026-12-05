/* Nova TV - yardımcı fonksiyonlar */
var U = (function () {
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function hash(str) {
    var h = 5381, i = str.length;
    while (i) h = (h * 33) ^ str.charCodeAt(--i);
    return (h >>> 0).toString(36);
  }

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // XHR tabanlı metin indirme (eski Tizen sürümleriyle uyumlu)
  function fetchText(url, opts) {
    opts = opts || {};
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('GET', url, true);
      x.timeout = opts.timeout || (S.get('adv.timeout') * 1000) || 30000;
      if (opts.headers) for (var k in opts.headers) { try { x.setRequestHeader(k, opts.headers[k]); } catch (e) {} }
      try { x.overrideMimeType('text/plain; charset=utf-8'); } catch (e) {}
      x.onload = function () {
        if (x.status >= 200 && x.status < 300 || (x.status === 0 && x.responseText)) resolve(x.responseText);
        else reject(new Error('HTTP ' + x.status));
      };
      x.onerror = function () { reject(new Error(t('err.network'))); };
      x.ontimeout = function () { reject(new Error(t('err.timeout'))); };
      x.send();
    });
  }

  // Binary indirme (gzip EPG için)
  function fetchBuffer(url, timeout) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('GET', url, true);
      x.responseType = 'arraybuffer';
      x.timeout = timeout || 60000;
      x.onload = function () { (x.status >= 200 && x.status < 300) ? resolve(x.response) : reject(new Error('HTTP ' + x.status)); };
      x.onerror = function () { reject(new Error(t('err.network'))); };
      x.ontimeout = function () { reject(new Error(t('err.timeout'))); };
      x.send();
    });
  }

  function debounce(fn, ms) {
    var tm;
    return function () {
      var a = arguments, self = this;
      clearTimeout(tm);
      tm = setTimeout(function () { fn.apply(self, a); }, ms);
    };
  }

  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    var mm = (m < 10 ? '0' : '') + m, ss = (s < 10 ? '0' : '') + s;
    return h ? h + ':' + mm + ':' + ss : mm + ':' + ss;
  }

  function hhmm(d) {
    d = d instanceof Date ? d : new Date(d);
    var h = d.getHours(), m = d.getMinutes();
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function initials(name) {
    var w = String(name || '?').replace(/[^\wçğıöşüÇĞİÖŞÜ\s]/g, ' ').trim().split(/\s+/);
    return ((w[0] || '?')[0] + (w[1] ? w[1][0] : (w[0] || '')[1] || '')).toUpperCase();
  }

  // İsimden tutarlı renk üret
  function hue(name) { var h = 0, s = String(name || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }

  function norm(s) {
    return String(s || '').toLocaleLowerCase('tr')
      .replace(/[çc]/g, 'c').replace(/[ğg]/g, 'g').replace(/[ıi̇i]/g, 'i')
      .replace(/[öo]/g, 'o').replace(/[şs]/g, 's').replace(/[üu]/g, 'u');
  }

  var ICONS = {
    home: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    live: '<rect x="2.5" y="6" width="19" height="13" rx="2.5"/><path d="m8 2.5 4 3.5 4-3.5"/>',
    movie: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4M3 12h18"/>',
    series: '<rect x="2.5" y="7" width="19" height="13" rx="2"/><path d="M5.5 4h13M8 1.5h8"/><path d="m10 10.5 4.5 3-4.5 3z" class="f"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5"/>',
    list: '<path d="M4 6h11M4 12h11M4 18h7"/><circle cx="18.5" cy="16.5" r="2.5"/><path d="M21 16.5V7l-3-1"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    play: '<path d="M7 4.5v15l12.5-7.5z" class="f"/>',
    pause: '<rect x="6" y="4.5" width="4" height="15" rx="1" class="f"/><rect x="14" y="4.5" width="4" height="15" rx="1" class="f"/>',
    back10: '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 3v4.5h4.5"/><text x="12" y="15.5" font-size="7" text-anchor="middle" class="tx">10</text>',
    fwd10: '<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 3v4.5h-4.5"/><text x="12" y="15.5" font-size="7" text-anchor="middle" class="tx">10</text>',
    audio: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    subs: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M6 12.5h4M12 12.5h6M6 15.5h7M15 15.5h3"/>',
    hd: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M7 9v6M7 12h3.5M10.5 9v6M14 9v6h1.5a3 3 0 0 0 0-6z"/>',
    aspect: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M6 10V8h3M18 14v2h-3"/>',
    speed: '<path d="M12 21a9 9 0 1 1 9-9"/><path d="m12 12 4.5-4.5"/><circle cx="12" cy="12" r="1.3" class="f"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    prev: '<path d="M6 5v14M19 5 9 12l10 7z"/>',
    next: '<path d="M18 5v14M5 5l10 7-10 7z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    github: '<path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.8-4M4 4v3.5h3.5M4 13a8 8 0 0 0 14.8 4M20 20v-3.5h-3.5"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    folder: '<path d="M3 6.5a1.5 1.5 0 0 1 1.5-1.5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/>',
    picture: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    shield: '<path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z"/>',
    code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
    epg: '<rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M3 9h18M8 2.5v3M16 2.5v3M7 13h4M13 13h4M7 17h6"/>'
  };
  function icon(name, cls) {
    return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24">' + (ICONS[name] || '') + '</svg>';
  }

  return {
    $: $, $$: $$, esc: esc, hash: hash, uid: uid, fetchText: fetchText, fetchBuffer: fetchBuffer,
    debounce: debounce, fmtTime: fmtTime, hhmm: hhmm, clamp: clamp, initials: initials, hue: hue,
    norm: norm, icon: icon
  };
})();
