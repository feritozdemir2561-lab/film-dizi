/* Nova TV - uygulama kabuğu: menü, yönlendirme, tuş dağıtımı */
var App = (function () {
  var NAV = [
    { id: 'home', icon: 'home', l: 'nav.home' },
    { id: 'live', icon: 'live', l: 'nav.live' },
    { id: 'movies', icon: 'movie', l: 'nav.movies' },
    { id: 'series', icon: 'series', l: 'nav.series' },
    { id: 'search', icon: 'search', l: 'nav.search' },
    { id: 'playlists', icon: 'list', l: 'nav.playlists' },
    { id: 'settings', icon: 'settings', l: 'nav.settings' }
  ];
  var navEl = document.getElementById('nav'), view = document.getElementById('view'), stage = document.getElementById('stage');
  var current = null, curId = null, navIdx = 0, area = 'nav', navT;

  /* ---------- Ölçekleme: arayüz 1920x1080 tasarlandı ---------- */
  function scale() {
    var k = window.innerWidth / 1920;
    stage.style.transform = 'scale(' + k + ')';
  }

  function stageRect(e) {
    var r = e.getBoundingClientRect(), k = window.innerWidth / 1920;
    return { x: r.left / k, y: r.top / k, w: r.width / k, h: r.height / k };
  }

  /* ---------- Tema ---------- */
  function applyTheme() {
    var b = document.body;
    b.className = b.className.replace(/\b(theme|accent)-\S+|\bno-anim\b|\bno-clock\b/g, '').trim();
    b.classList.add('theme-' + S.get('ui.theme'), 'accent-' + S.get('ui.accent'));
    if (!S.get('ui.anim')) b.classList.add('no-anim');
    if (!S.get('ui.clock')) b.classList.add('no-clock');
    document.documentElement.lang = S.get('ui.lang');
  }

  /* ---------- Menü ---------- */
  function renderNav() {
    navEl.innerHTML = '<div class="brand"><i class="logo-mark">' + U.icon('play') + '</i><span>Nova<b>TV</b></span></div><div class="nav-items">' +
      NAV.map(function (n, i) { return '<div class="nav-i" data-i="' + i + '">' + U.icon(n.icon) + '<span>' + t(n.l) + '</span></div>'; }).join('') +
      '</div><div class="nav-foot"><i class="spinner"></i><span class="nav-status"></span></div>';
    paintNav();
  }
  function paintNav() {
    U.$$('.nav-i', navEl).forEach(function (n, i) {
      n.classList.toggle('focus', area === 'nav' && i === navIdx);
      n.classList.toggle('on', NAV[i].id === curId);
    });
    document.body.classList.toggle('nav-open', area === 'nav');
  }

  function go(id, enter) {
    var i = NAV.findIndex(function (n) { return n.id === id; });
    if (i < 0) return;
    if (id === 'settings' && S.get('parent.lockSettings') && S.get('parent.pin') && curId !== 'settings') {
      UI.guard(function () { doGo(i, id, enter); });
      return;
    }
    doGo(i, id, enter);
  }
  function doGo(i, id, enter) {
    navIdx = i;
    if (curId !== id) mount(id);
    if (enter) focusContent(); else paintNav();
  }

  function mount(id) {
    if (current && current.unmount) current.unmount();
    curId = id; current = Screens[id];
    view.className = 'v-' + id;
    view.innerHTML = '';
    current.mount(view);
    paintNav();
  }

  function focusContent() {
    area = 'content'; paintNav();
    if (current && current.enter) current.enter();
  }
  function focusNav() {
    area = 'nav';
    navIdx = NAV.findIndex(function (n) { return n.id === curId; });
    if (current && current.leave) current.leave();
    paintNav();
  }

  /* ---------- Tuş dağıtımı ---------- */
  function onKeyDown(e) {
    var k = Keys.name(e);
    if (!k) return;
    if (k === 'volup' || k === 'voldown' || k === 'mute' || k === 'exit') return; // sisteme bırak
    e.preventDefault();
    handleKey(k);
  }

  // Android tarafı (geri, medya, renkli tuşlar) buraya isim olarak gönderir
  function key(k) {
    var ae = document.activeElement;
    if (ae && ae.tagName === 'INPUT') {
      if (k === 'back') { ae.blur(); return; }
      if (k !== 'playpause' && k !== 'stop') return;
    }
    handleKey(k);
  }

  function handleKey(k) {
    var top = UI.top();
    if (top) { top.onKey(k); return; }
    if (area === 'nav') return navKey(k);
    var handled = current && current.onKey ? current.onKey(k) : false;
    if (!handled && (k === 'left' || k === 'back')) focusNav();
  }

  function navKey(k) {
    if (k === 'up' || k === 'down') {
      navIdx = U.clamp(navIdx + (k === 'up' ? -1 : 1), 0, NAV.length - 1);
      paintNav();
      clearTimeout(navT);
      var id = NAV[navIdx].id;
      // Ayar kilidi varsa yalnızca Enter ile aç
      if (!(id === 'settings' && S.get('parent.lockSettings') && S.get('parent.pin')))
        navT = setTimeout(function () { if (area === 'nav' && NAV[navIdx].id === id && curId !== id) mount(id); paintNav(); }, 380);
    } else if (k === 'right' || k === 'enter') {
      clearTimeout(navT);
      go(NAV[navIdx].id, true);
    } else if (k === 'back') {
      if (curId !== 'home') { go('home'); }
      else UI.confirm(t('app.exitQ'), exit, { title: t('app.exit'), yes: t('app.exitYes'), no: t('ui.cancel'), focusNo: true });
    } else if (/^\d$/.test(k) && Lib.get().live.length) {
      go('live', true); current.onKey(k);
    }
  }

  function exit() {
    Player.stop();
    if (window.NovaAndroid) { NovaAndroid.exit(); return; }
    try { tizen.application.getCurrentApplication().exit(); } catch (e) { window.close(); }
  }

  /* ---------- İçerik açma ---------- */
  function openItem(it, ctx) {
    if (!it) return;
    ctx = ctx || {};
    var run = function () {
      if (it.type === 'live') {
        var list = (ctx.list || []).map(function (x) { return x.item ? Lib.resolve(x.item) : x; }).filter(function (x) { return x.type === 'live'; });
        PlayerUI.open(it, { list: list.length > 1 ? list : null });
      } else if (it.type === 'movie') { if (ctx.resume) playVod(it, {}); else Details.movie(it); }
      else if (it.type === 'show') { var sr = Lib.series(it.id); if (sr) Details.series(sr); else UI.toast(t('lib.missing')); }
      else if (it.type === 'series') playVod(it, {});
    };
    if (it.adult && S.get('parent.pin')) UI.guard(run); else run();
  }

  function playVod(it, o) {
    o = o || {};
    var p = Store.getProgress(it.id), mode = S.get('video.resume');
    var can = p && p.pos > 30 && p.dur && p.pos < p.dur * 0.95;
    if (o.noAsk || !can || mode === 'never') return PlayerUI.open(it, { start: o.noAsk ? o.start || 0 : 0 });
    if (mode === 'always') return PlayerUI.open(it, { start: p.pos });
    UI.confirm(t('vod.resumeQ', U.fmtTime(p.pos)), function () { PlayerUI.open(it, { start: p.pos }); },
      { title: it.name, yes: t('vod.resume'), no: t('vod.restart'), onNo: function () { PlayerUI.open(it, { start: 0 }); } });
  }

  /* ---------- Yenileme ---------- */
  function refresh() {
    if (!current) return;
    var key = current.keepFocus ? current.keepFocus() : null;
    var wasContent = area === 'content';
    mount(curId);
    if (wasContent) { area = 'content'; paintNav(); current.enter && current.enter(); if (key && current.restoreFocus) current.restoreFocus(key); }
  }
  function refreshSoft() {
    if (curId === 'home') refresh();
    else if (current && current.refresh) current.refresh();
  }
  function rebuild() { applyTheme(); renderNav(); refresh(); }

  /* ---------- Saat ---------- */
  function clock() { document.getElementById('clock').textContent = U.hhmm(new Date()); }

  /* ---------- Açılış ---------- */
  function boot() {
    if (!Keys.isTizen() && !Keys.isAndroid()) document.documentElement.classList.add('pc');
    if (Keys.isAndroid()) document.documentElement.classList.add('android');
    // Eski Tizen tarayıcılarında flex 'gap' yoksa yedek stilleri etkinleştir
    var fg = document.createElement('div'); fg.style.cssText = 'display:flex;flex-direction:column;gap:1px;position:absolute';
    fg.appendChild(document.createElement('div')); fg.appendChild(document.createElement('div'));
    document.body.appendChild(fg); if (fg.scrollHeight !== 1) document.documentElement.classList.add('no-fgap'); fg.parentNode.removeChild(fg);
    scale(); window.addEventListener('resize', scale);
    applyTheme(); renderNav(); Keys.register();
    document.addEventListener('keydown', onKeyDown);
    clock(); setInterval(clock, 10000);

    var splash = document.createElement('div');
    splash.id = 'splash';
    splash.innerHTML = '<i class="logo-mark big">' + U.icon('play') + '</i><div>Nova<b>TV</b></div><span class="spinner"></span>';
    stage.appendChild(splash);
    var hideSplash = function () { splash.classList.add('hide'); setTimeout(function () { if (splash.parentNode) splash.parentNode.removeChild(splash); }, 600); };

    var start = S.get('ui.start'), first = true;
    Lib.onUpdate(function (e) {
      var foot = U.$('.nav-status', navEl);
      document.body.classList.toggle('lib-loading', e.type === 'loading');
      if (e.type === 'loading') { if (foot) foot.textContent = t('lib.loading'); return; }
      if (e.type !== 'ready') return;
      if (foot) foot.textContent = '';
      if (first) {
        first = false; hideSplash();
        var d = Lib.get();
        if (!d.all.length) { go('home', true); }
        else if (start === 'live') go('live', true);
        else if (start === 'last' && Store.lastChannel() && d.byId[Store.lastChannel()]) { go('live', true); PlayerUI.open(d.byId[Store.lastChannel()], { onExit: function () { if (curId === 'live') refresh(); } }); }
        else go('home', true);
        if (e.errors && e.errors.length) UI.toast(t('lib.someErr', e.errors.length), 4000);
        return;
      }
      // Arka planda güncellendi: ekranı yenile (oynatma ve diyalog yoksa)
      if (!UI.count() && curId !== 'live') refresh();
    });
    // Hazır listeleri ilk açılışta ekle
    if (!S.ls('seeded') && window.NOVA_DEFAULTS) {
      NOVA_DEFAULTS.forEach(function (d) {
        if (!Store.sources().some(function (x) { return x.url === d.url; }))
          Store.addSource({ type: 'url', url: d.url, name: d.name, kind: d.kind || 'auto' });
      });
      S.ls('seeded', 1);
    }
    // Uzaktan liste dosyasını (listeler.txt) eşitle, sonra listeleri yükle
    Remote.sync(6000).then(function () { Lib.load(false); });
    setTimeout(function () { if (first && Lib.busy()) { hideSplash(); if (!current) go('home'); } }, 6000);
  }

  return {
    boot: boot, key: key, go: go, focusNav: focusNav, openItem: openItem, playVod: playVod, stageRect: stageRect,
    applyTheme: applyTheme, refresh: refresh, refreshSoft: refreshSoft, rebuild: rebuild, current: function () { return curId; }
  };
})();

window.onload = App.boot;
