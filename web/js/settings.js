/* Nova TV - Ayarlar ekranı */
Screens.settings = (function () {
  var el, catZone, setZone, focus = 'cats', cat = 0;

  function o(v, l) { return { v: v, l: l }; }
  function langs() { return [o('auto', t('o.auto')), o('tur', 'Türkçe'), o('eng', 'English'), o('deu', 'Deutsch'), o('fra', 'Français'), o('ara', 'العربية'), o('rus', 'Русский'), o('spa', 'Español'), o('ita', 'Italiano')]; }

  function defs() {
    var av = Player.hasAV();
    return [
      { id: 'video', icon: 'hd', name: t('set.video'), items: [
        { k: 'video.engine', type: 'select', l: t('set.engine'), d: av ? t('set.engineD') : t('set.engineNoAv'), opts: [o('avplay', t('o.avplay')), o('html5', t('o.html5'))] },
        { k: 'video.quality', type: 'select', l: t('set.quality'), d: t('set.qualityD'), opts: [o('auto', t('o.autoBest')), o('2160', '4K · 2160p'), o('1440', 'QHD · 1440p'), o('1080', 'Full HD · 1080p'), o('720', 'HD · 720p'), o('480', 'SD · 480p'), o('360', '360p')] },
        { k: 'video.uhd', type: 'select', l: t('set.uhd'), d: t('set.uhdD') + (Player.uhdSupported() ? ' ✓ ' + t('set.uhdYes') : ''), opts: [o('auto', t('o.auto')), o('on', t('o.on')), o('off', t('o.off'))] },
        { k: 'video.buffer', type: 'select', l: t('set.buffer'), d: t('set.bufferD'), opts: [2, 3, 5, 10, 15, 20, 30].map(function (n) { return o(n, n + ' ' + t('u.sec')); }) },
        { k: 'video.retry', type: 'select', l: t('set.retry'), d: t('set.retryD'), opts: [0, 1, 2, 3, 5, 10].map(function (n) { return o(n, n ? String(n) : t('o.off')); }) },
        { k: 'video.resume', type: 'select', l: t('set.resume'), opts: [o('ask', t('o.ask')), o('always', t('o.always')), o('never', t('o.never'))] },
        { k: 'video.autonext', type: 'toggle', l: t('set.autonext'), d: t('set.autonextD') },
        { k: 'video.seekStep', type: 'select', l: t('set.seek'), opts: [5, 10, 15, 30, 60].map(function (n) { return o(n, n + ' ' + t('u.sec')); }) }
      ] },
      { id: 'audio', icon: 'audio', name: t('set.audio'), items: [
        { k: '$volume', type: 'slider', l: t('set.volume'), min: 0, max: 100, step: 1, get: function () { return Player.Vol.get(); }, set: function (v) { return Player.Vol.set(v); } },
        { k: '$mute', type: 'toggle', l: t('set.mute'), get: function () { return Player.Vol.muted(); }, set: function (v) { Player.Vol.mute(v); } },
        { k: 'audio.lang', type: 'select', l: t('set.audioLang'), d: t('set.audioLangD'), opts: langs() },
        { k: '$audioinfo', type: 'info', l: t('set.audioTv'), d: t('set.audioTvD') }
      ] },
      { id: 'picture', icon: 'picture', name: t('set.picture'), items: [
        { k: 'video.aspect', type: 'select', l: t('set.aspect'), d: t('set.aspectD'), opts: aspectOpts() },
        { k: 'picture.dim', type: 'slider', l: t('set.dim'), d: t('set.dimD'), min: 0, max: 80, step: 5, unit: '%' },
        { k: 'picture.warm', type: 'slider', l: t('set.warm'), d: t('set.warmD'), min: 0, max: 40, step: 5, unit: '%' },
        { k: 'picture.brightness', type: 'slider', l: t('set.bright'), d: t('set.h5only'), min: 50, max: 150, step: 5, unit: '%' },
        { k: 'picture.contrast', type: 'slider', l: t('set.contrast'), d: t('set.h5only'), min: 50, max: 150, step: 5, unit: '%' },
        { k: 'picture.saturation', type: 'slider', l: t('set.sat'), d: t('set.h5only'), min: 0, max: 200, step: 10, unit: '%' },
        { k: '$picinfo', type: 'info', l: t('set.picTv'), d: t('set.picTvD') }
      ] },
      { id: 'subs', icon: 'subs', name: t('set.subs'), items: [
        { k: 'sub.enabled', type: 'toggle', l: t('set.subOn') },
        { k: 'sub.lang', type: 'select', l: t('set.subLang'), opts: langs() },
        { k: 'sub.size', type: 'select', l: t('set.subSize'), opts: [o('S', t('o.small')), o('M', t('o.medium')), o('L', t('o.large')), o('XL', t('o.xlarge'))] },
        { k: 'sub.color', type: 'select', l: t('set.subColor'), opts: [o('white', t('c.white')), o('yellow', t('c.yellow')), o('cyan', t('c.cyan')), o('green', t('c.green'))] },
        { k: 'sub.bg', type: 'select', l: t('set.subBg'), opts: [o('none', t('o.none')), o('shadow', t('o.shadow')), o('box', t('o.box'))] },
        { k: 'sub.pos', type: 'select', l: t('set.subPos'), opts: [o('bottom', t('o.bottom')), o('low', t('o.lower')), o('mid', t('o.middle'))] },
        { k: '$subpreview', type: 'preview' }
      ] },
      { id: 'ui', icon: 'menu', name: t('set.ui'), items: [
        { k: 'ui.lang', type: 'select', l: t('set.lang'), opts: [o('tr', 'Türkçe'), o('en', 'English')] },
        { k: 'ui.theme', type: 'select', l: t('set.theme'), opts: [o('night', t('th.night')), o('oled', t('th.oled')), o('ocean', t('th.ocean')), o('sunset', t('th.sunset'))] },
        { k: 'ui.accent', type: 'select', l: t('set.accent'), opts: ['violet', 'blue', 'cyan', 'green', 'orange', 'red', 'pink'].map(function (c) { return o(c, t('ac.' + c)); }), swatch: true },
        { k: 'ui.cards', type: 'select', l: t('set.cards'), d: t('set.cardsD'), opts: [o('S', t('o.small')), o('M', t('o.medium')), o('L', t('o.large'))] },
        { k: 'ui.start', type: 'select', l: t('set.start'), opts: [o('home', t('nav.home')), o('live', t('nav.live')), o('last', t('o.lastCh'))] },
        { k: 'ui.preview', type: 'toggle', l: t('set.preview'), d: t('set.previewD') },
        { k: 'ui.osdTimeout', type: 'select', l: t('set.osd'), opts: [3, 5, 8, 12, 20].map(function (n) { return o(n, n + ' ' + t('u.sec')); }) },
        { k: 'ui.zapKeys', type: 'toggle', l: t('set.zap'), d: t('set.zapD') },
        { k: 'ui.numbers', type: 'toggle', l: t('set.numbers') },
        { k: 'ui.clock', type: 'toggle', l: t('set.clock') },
        { k: 'ui.anim', type: 'toggle', l: t('set.anim'), d: t('set.animD') }
      ] },
      { id: 'parent', icon: 'shield', name: t('set.parent'), items: [
        { k: '$pin', type: 'action', l: S.get('parent.pin') ? t('set.pinChange') : t('set.pinSet'), d: t('set.pinD'), v: S.get('parent.pin') ? '••••' : t('o.off') },
        S.get('parent.pin') ? { k: '$pinoff', type: 'action', l: t('set.pinRemove') } : null,
        { k: 'parent.hideAdult', type: 'toggle', l: t('set.adult'), d: t('set.adultD'), guard: true },
        { k: 'parent.lockSettings', type: 'toggle', l: t('set.lockSet'), d: t('set.lockSetD'), guard: true }
      ] },
      { id: 'lists', icon: 'list', name: t('set.lists'), items: [
        { k: '$playlists', type: 'action', l: t('set.manage'), d: t('pl.stats', Lib.get().live.length, Lib.get().movie.length, Lib.get().series.length) },
        { k: 'adv.refresh', type: 'select', l: t('set.refresh'), d: t('set.refreshD'), opts: [o(0, t('o.off')), o(6, t('time.hour', 6)), o(12, t('time.hour', 12)), o(24, t('time.hour', 24)), o(72, t('time.day', 3))] },
        { k: 'adv.remoteList', type: 'text', l: t('set.remote'), d: t('set.remoteD'), ph: 'https://raw.githubusercontent.com/.../listeler.txt' },
        { k: '$remotesync', type: 'action', l: t('set.remoteSync'), d: remoteInfo() },
        { k: 'adv.epg', type: 'toggle', l: t('set.epg'), d: t('set.epgD') },
        { k: 'adv.epgUrl', type: 'text', l: t('set.epgUrl'), d: t('set.epgUrlD'), ph: 'https://.../epg.xml.gz' },
        { k: '$epgreload', type: 'action', l: t('set.epgReload'), d: epgInfo() },
        { k: 'adv.ghToken', type: 'text', l: t('set.ghToken'), d: t('set.ghTokenD'), secret: true }
      ] },
      { id: 'adv', icon: 'code', name: t('set.adv'), items: [
        { k: 'adv.ua', type: 'text', l: t('set.ua'), d: t('set.uaD'), ph: 'Mozilla/5.0 ...' },
        { k: 'adv.timeout', type: 'select', l: t('set.timeout'), opts: [10, 20, 30, 60, 120].map(function (n) { return o(n, n + ' ' + t('u.sec')); }) },
        { k: '$clearcache', type: 'action', l: t('set.clearCache'), d: t('set.clearCacheD') },
        { k: '$clearhist', type: 'action', l: t('set.clearHist') },
        { k: '$clearfav', type: 'action', l: t('set.clearFav') },
        { k: '$reset', type: 'action', l: t('set.reset'), d: t('set.resetD') }
      ] },
      { id: 'about', icon: 'info', name: t('set.about'), items: aboutItems() }
    ].map(function (c) { c.items = c.items.filter(Boolean); return c; });
  }

  function remoteInfo() {
    var st = Remote.status();
    if (!Remote.url()) return t('o.off');
    if (!st.ts) return t('set.remoteNever');
    return st.error ? t('set.remoteErr', st.error) : t('set.remoteOk', st.count);
  }

  function aspectOpts() { return [o('letter', t('asp.letter')), o('full', t('asp.full')), o('crop', t('asp.crop')), o('origin', t('asp.origin')), o('auto', t('asp.auto'))]; }

  function epgInfo() { var i = EPG.info(); return t('set.epgInfo', i.channels, i.programmes) + (i.status && i.status !== 'ok' ? ' · ' + i.status : ''); }

  function tv(fn, def) { try { return fn(); } catch (e) { return def || '—'; } }
  function aboutItems() {
    var d = Lib.get();
    var dv = Player.device ? Player.device() : {};
    if (window.NovaAndroid) {
      return [
        [t('ab.app'), 'Nova TV ' + (dv.version || '1.0.0') + ' (Android)'],
        [t('ab.model'), (dv.maker || '') + ' ' + (dv.model || '')],
        [t('ab.os'), 'Android ' + (dv.android || '—')],
        [t('ab.uhd'), dv.uhd ? t('o.yes') : t('o.no')],
        [t('ab.hdr'), dv.hdr ? t('o.yes') : t('o.no')],
        [t('ab.engine'), Player.engine() === 'android' ? 'ExoPlayer (Media3)' : 'HTML5 Video'],
        [t('ab.content'), t('pl.stats', d.live.length, d.movie.length, d.series.length)],
        [t('ab.keys'), t('ab.keysD')]
      ].map(function (r, i) { return { k: '$ab' + i, type: 'info', l: r[0], v: r[1] }; });
    }
    var rows = [
      [t('ab.app'), 'Nova TV 1.0.0'],
      [t('ab.model'), tv(function () { return webapis.productinfo.getRealModel() || webapis.productinfo.getModel(); })],
      [t('ab.fw'), tv(function () { return webapis.productinfo.getFirmware(); })],
      [t('ab.tizen'), tv(function () { return tizen.systeminfo.getCapability('http://tizen.org/feature/platform.version'); })],
      [t('ab.uhd'), Player.uhdSupported() ? t('o.yes') : tv(function () { return webapis.productinfo ? t('o.no') : '—'; })],
      [t('ab.hdr'), tv(function () { return webapis.avinfo.isHdrTvSupport() ? t('o.yes') : t('o.no'); })],
      [t('ab.engine'), Player.engine() === 'avplay' ? 'Samsung AVPlay' : 'HTML5 Video'],
      [t('ab.content'), t('pl.stats', d.live.length, d.movie.length, d.series.length)],
      [t('ab.keys'), t('ab.keysD')]
    ];
    return rows.map(function (r, i) { return { k: '$ab' + i, type: 'info', l: r[0], v: r[1] }; });
  }

  function valueOf(it) { return it.get ? it.get() : it.k.charAt(0) === '$' ? it.v : S.get(it.k); }

  function renderItem(it) {
    var v = valueOf(it), r = '';
    if (it.type === 'select') {
      var op = it.opts.filter(function (x) { return String(x.v) === String(v); })[0];
      r = '<div class="set-v sel">‹ <b>' + (it.swatch ? '<i class="sw" data-c="' + v + '"></i>' : '') + U.esc(op ? op.l : v) + '</b> ›</div>';
    } else if (it.type === 'toggle') r = '<div class="set-v"><i class="tog' + (v ? ' on' : '') + '"><b></b></i></div>';
    else if (it.type === 'slider') {
      var p = (v - it.min) / (it.max - it.min) * 100;
      r = '<div class="set-v sl"><i class="slbar"><b style="width:' + p + '%"></b></i><span>' + v + (it.unit || '') + '</span></div>';
    } else if (it.type === 'text') r = '<div class="set-v txt">' + U.esc(v ? (it.secret ? '••••••' + String(v).slice(-4) : v) : t('o.notSet')) + '</div>';
    else if (it.type === 'action') r = '<div class="set-v">' + (it.v ? '<span>' + U.esc(it.v) + '</span>' : '') + ' ›</div>';
    else if (it.type === 'info') r = '<div class="set-v info">' + U.esc(it.v || '') + '</div>';
    else if (it.type === 'preview') return '<div class="sub-prev"><div class="subtitles ' + subClass() + '"><span>' + t('set.subSample') + '</span></div></div>';
    var focusable = it.type !== 'info';
    return '<div class="set' + (focusable ? ' fx' : ' ro') + '" data-k="' + it.k + '"><div class="set-l"><b>' + U.esc(it.l) + '</b>' + (it.d ? '<span>' + U.esc(it.d) + '</span>' : '') + '</div>' + r + '</div>';
  }

  var items = [];
  function mount(view) {
    var D = defs();
    view.innerHTML = '<div class="settings"><div class="cats"><h1>' + t('nav.settings') + '</h1>' + D.map(function (c, i) {
      return '<div class="cat fx" data-c="' + i + '">' + U.icon(c.icon) + '<span>' + U.esc(c.name) + '</span></div>';
    }).join('') + '</div><div class="set-list scroll"></div></div>';
    el = view.firstChild;
    catZone = new UI.FocusZone(U.$('.cats', el), { onFocus: function (n) { showCat(+n.getAttribute('data-c')); }, onEnter: function () { setFocus('items'); } });
    setZone = new UI.FocusZone(U.$('.set-list', el), { onEnter: activate, onDir: adjust });
    showCat(cat);
    catZone.focus(U.$('[data-c="' + cat + '"]', el), true);
    setFocus('cats', true);
  }

  function showCat(i) {
    cat = i; var D = defs(); items = D[i].items;
    U.$$('.cat', el).forEach(function (n) { n.classList.toggle('on', +n.getAttribute('data-c') === i); });
    var list = U.$('.set-list', el);
    list.innerHTML = '<h2>' + U.icon(D[i].icon) + U.esc(D[i].name) + '</h2>' + items.map(renderItem).join('');
    list.scrollTop = 0;
  }

  function rerender(k) {
    var keep = setZone.cur ? setZone.cur.getAttribute('data-k') : k;
    showCat(cat);
    var n = U.$('[data-k="' + keep + '"]', el);
    if (focus === 'items' && n) setZone.focus(n, true);
  }

  function find(k) { return items.filter(function (x) { return x.k === k; })[0]; }

  function apply(it, v) {
    if (it.set) it.set(v); else S.set(it.k, v);
    afterChange(it.k);
    rerender(it.k);
  }

  function afterChange(k) {
    if (k === 'ui.lang') { App.rebuild(); return; }
    if (/^ui\.(theme|accent|anim|clock)$/.test(k)) App.applyTheme();
    if (k === 'parent.hideAdult') Lib.load(false);
    if (k === 'adv.remoteList') Remote.sync(10000).then(function () { Lib.load(false); });
    if (k === 'adv.epgUrl' || k === 'adv.epg') { EPG.clear(); Lib.load(false); }
  }

  function guarded(it, fn) { if (it.guard) UI.guard(fn); else fn(); }

  function adjust(dir, node) {
    if (dir !== 'left' && dir !== 'right') return false;
    var it = node && find(node.getAttribute('data-k')); if (!it) return false;
    var v = valueOf(it), s = dir === 'right' ? 1 : -1;
    if (it.type === 'select') {
      var i = it.opts.findIndex(function (x) { return String(x.v) === String(v); });
      var n = it.opts[(i + s + it.opts.length) % it.opts.length];
      guarded(it, function () { apply(it, n.v); });
      return true;
    }
    if (it.type === 'slider') { apply(it, U.clamp(+v + s * it.step, it.min, it.max)); return true; }
    if (dir === 'left') { setFocus('cats'); return true; }
    return true;
  }

  function activate(node) {
    var k = node.getAttribute('data-k'), it = find(k); if (!it) return;
    if (it.type === 'toggle') guarded(it, function () { apply(it, !valueOf(it)); });
    else if (it.type === 'select') UI.select({ title: it.l, desc: it.d, value: valueOf(it), options: it.opts.map(function (x) { return { label: x.l, value: x.v }; }), onSelect: function (v) { guarded(it, function () { apply(it, v); }); } });
    else if (it.type === 'text') UI.input({ title: it.l, desc: it.d, value: S.get(k), placeholder: it.ph, onDone: function (v) { apply(it, v); } });
    else if (it.type === 'action') action(k);
  }

  function action(k) {
    if (k === '$playlists') App.go('playlists', true);
    else if (k === '$pin') UI.guard(function () {
      UI.pin({ title: t('pin.new'), desc: t('pin.newD'), onOk: function (p1) {
        UI.pin({ title: t('pin.repeat'), check: p1, onOk: function () { S.set('parent.pin', p1); UI.toast(t('pin.saved')); rerender(); } });
      } });
    });
    else if (k === '$pinoff') UI.guard(function () { S.set('parent.pin', ''); S.set('parent.lockSettings', false); UI.toast(t('pin.removed')); rerender(); });
    else if (k === '$remotesync') { UI.toast(t('set.remoteSyncing')); Remote.sync(10000).then(function (r) { UI.toast(r.error ? t('set.remoteErr', r.error) : t('set.remoteOk', r.count || 0)); Lib.load(false); rerender(); }); }
    else if (k === '$epgreload') { EPG.clear(); UI.toast(t('set.epgLoading')); Lib.load(false); }
    else if (k === '$clearcache') UI.confirm(t('set.clearCacheQ'), function () { Cache.clear().then(function () { UI.toast(t('set.done')); }); });
    else if (k === '$clearhist') UI.confirm(t('set.clearHistQ'), function () { Store.clearHistory(); UI.toast(t('set.done')); });
    else if (k === '$clearfav') UI.confirm(t('set.clearFavQ'), function () { Store.clearFavs(); UI.toast(t('set.done')); });
    else if (k === '$reset') UI.confirm(t('set.resetQ'), function () { S.reset(); App.rebuild(); UI.toast(t('set.done')); }, { focusNo: true });
  }

  function subClass() { return 'sz-' + S.get('sub.size') + ' col-' + S.get('sub.color') + ' bg-' + S.get('sub.bg'); }

  function setFocus(f, silent) {
    focus = f;
    if (f === 'cats') { setZone.blur(); catZone.refocus(); }
    else { catZone.blur(); el.querySelector('.cat.on').classList.add('focus-lite'); setZone.focus(0); }
    U.$$('.cat', el).forEach(function (n) { if (f === 'cats') n.classList.remove('focus-lite'); });
  }

  function onKey(k) {
    if (focus === 'cats') {
      if (k === 'right') { setFocus('items'); return true; }
      if (k === 'back') return false;
      var r = catZone.onKey(k);
      return r || k !== 'left';
    }
    if (k === 'back') { setFocus('cats'); return true; }
    if (k === 'left' && setZone.cur && !/select|slider/.test((find(setZone.cur.getAttribute('data-k')) || {}).type)) { setFocus('cats'); return true; }
    return setZone.onKey(k) || true;
  }

  return { mount: mount, onKey: onKey, enter: function () { setFocus(focus === 'items' ? 'items' : 'cats'); }, leave: function () { catZone.blur(); setZone.blur(); }, unmount: function () { el = null; }, subClass: subClass };
})();
