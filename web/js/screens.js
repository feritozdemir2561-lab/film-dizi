/* Nova TV - ekranlar: Ana Sayfa, Canlı TV, Filmler, Diziler, Arama, Listeler, Detay sayfaları */
var Screens = {};

/* ---------- Ortak kart şablonları ---------- */
var Card = {
  poster: function (it) {
    var prog = it.type !== 'live' && it.type !== 'show' ? Store.getProgress(it.id) : null;
    var pct = prog && prog.dur ? U.clamp(prog.pos / prog.dur * 100, 0, 100) : 0;
    var sub = it.type === 'show' ? t('series.count', it.count || 0) : (it.type === 'live' ? (it.num ? '#' + it.num + ' · ' : '') + it.group : it.group);
    return '<div class="card poster' + (it.type === 'live' ? ' logo-fit' : '') + '"><div class="art">' + UI.poster(it) +
      (Store.isFav(it.id) ? '<i class="fav">' + U.icon('star') + '</i>' : '') +
      (it.type === 'live' ? '<i class="badge live-b">' + t('lib.live') + '</i>' : '') +
      (pct ? '<div class="pbar"><b style="width:' + pct + '%"></b></div>' : '') +
      '</div><div class="ttl">' + U.esc(it.name) + '</div><div class="sub">' + U.esc(sub || '') + '</div></div>';
  },
  wide: function (h) {
    var it = h.item || h, pct = h.dur ? U.clamp(h.pos / h.dur * 100, 0, 100) : 0;
    var label = it.se ? 'S' + pad(it.se.s) + 'E' + pad(it.se.e) + ' · ' + it.se.show : it.name;
    return '<div class="card wide"><div class="art">' + UI.poster(it) + '<div class="wide-grad"></div><div class="wide-t">' + U.esc(label) +
      '<small>' + (h.dur ? U.fmtTime(h.dur - h.pos) + ' ' + t('home.left') : '') + '</small></div>' +
      (pct ? '<div class="pbar"><b style="width:' + pct + '%"></b></div>' : '') + '</div></div>';
  },
  channel: function (it) {
    var nn = EPG.nowNext(it);
    return '<div class="card chan"><div class="art">' + UI.poster(it) + (Store.isFav(it.id) ? '<i class="fav">' + U.icon('star') + '</i>' : '') +
      '</div><div class="ttl">' + U.esc(it.name) + '</div><div class="sub">' + U.esc(nn && nn.now ? nn.now.t : it.group) + '</div></div>';
  },
  groupRow: function (g) {
    return '<div class="g-row"><span class="gi">' + U.icon(g.icon || 'folder') + '</span><span class="gn">' + U.esc(g.name) + '</span><span class="gc">' + (g.items ? g.items.length : '') + '</span></div>';
  }
};
function pad(n) { return (n < 10 ? '0' : '') + n; }

function emptyState(msg) {
  return '<div class="empty"><div class="empty-ic">' + U.icon('list') + '</div><h2>' + U.esc(msg || t('lib.empty')) + '</h2><p>' + t('lib.emptyHint') + '</p></div>';
}

/* Özel gruplar: Tümü / Favoriler / Son izlenenler */
function specialGroups(type) {
  var d = Lib.get(), list = type === 'series' ? d.series : d[type];
  var favs = Store.favs(type === 'series' ? 'show' : type).map(function (f) { return f.type === 'show' ? Lib.series(f.id) : Lib.resolve(f); }).filter(Boolean);
  var recent = [], seen = {};
  Store.history().forEach(function (h) {
    var it = h.item;
    if (type === 'series' && it.type === 'series') { var sr = Lib.series(it.seriesId); if (sr && !seen[sr.id]) { seen[sr.id] = 1; recent.push(sr); } }
    else if (it.type === type && !seen[it.id]) { seen[it.id] = 1; recent.push(Lib.resolve(it)); }
  });
  var out = [{ name: t('grp.all'), items: list, icon: type === 'live' ? 'live' : type === 'movie' ? 'movie' : 'series' }];
  if (favs.length) out.push({ name: t('grp.fav'), items: favs, icon: 'star', fav: true });
  if (recent.length) out.push({ name: t('grp.recent'), items: recent, icon: 'refresh' });
  return out.concat(d.groups[type]);
}

/* =====================================================================
 * ANA SAYFA
 * ===================================================================== */
Screens.home = (function () {
  var el, rows = [], r = 0, cols = [], zone = null, mode = 'rows';
  var STEP = { poster: 228, wide: 412, chan: 268 };

  function buildRows() {
    var d = Lib.get(), out = [];
    var cont = Store.history().filter(function (h) { return h.item.type !== 'live' && h.dur && h.pos > 30 && h.pos < h.dur * 0.95; }).slice(0, 20);
    if (cont.length) out.push({ title: t('home.continue'), kind: 'wide', items: cont });
    var fc = Store.favs('live').map(Lib.resolve);
    if (fc.length) out.push({ title: t('home.favch'), kind: 'chan', items: fc.slice(0, 40) });
    var rc = []; var seen = {};
    Store.history('live').forEach(function (h) { if (!seen[h.item.id]) { seen[h.item.id] = 1; rc.push(Lib.resolve(h.item)); } });
    if (rc.length) out.push({ title: t('home.recentch'), kind: 'chan', items: rc.slice(0, 30) });
    var fv = Store.favs('movie').concat(Store.favs('show')).map(function (f) { return f.type === 'show' ? (Lib.series(f.id) || f) : Lib.resolve(f); });
    if (fv.length) out.push({ title: t('home.favvod'), kind: 'poster', items: fv.slice(0, 40) });
    if (d.movie.length) out.push({ title: t('nav.movies'), kind: 'poster', items: d.movie.slice(-40).reverse(), more: 'movies' });
    if (d.series.length) out.push({ title: t('nav.series'), kind: 'poster', items: d.series.slice(0, 40), more: 'series' });
    if (d.live.length) out.push({ title: t('nav.live'), kind: 'chan', items: d.live.slice(0, 40), more: 'live' });
    d.groups.live.slice(0, 4).forEach(function (g) { if (g.items.length > 3) out.push({ title: g.name, kind: 'chan', items: g.items.slice(0, 30) }); });
    return out;
  }

  function mount(view) {
    rows = buildRows(); r = 0; cols = rows.map(function () { return 0; });
    var empty = !Store.sources().length;
    view.innerHTML = '<div class="home"><div class="hero"><div class="hero-bg"></div><div class="hero-shade"></div><div class="hero-c"></div></div>' +
      '<div class="rows"><div class="rows-in">' + rows.map(function (row, i) {
        return '<div class="row" data-r="' + i + '"><div class="row-h">' + U.esc(row.title) + '</div><div class="strip"><div class="strip-in k-' + row.kind + '">' +
          row.items.map(function (it) { return Card[row.kind === 'chan' ? 'channel' : row.kind](it); }).join('') + '</div></div></div>';
      }).join('') + '</div></div></div>';
    el = view.firstChild;
    if (empty || !rows.length) { mode = 'hero'; welcome(empty); }
    else { mode = 'rows'; hero(currentItem()); }
    paint(false);
  }

  function welcome(noSources) {
    var c = U.$('.hero-c', el);
    U.$('.hero', el).classList.add('big');
    c.innerHTML = '<div class="kicker">' + t('app.name') + '</div><h1>' + t(noSources ? 'home.welcome' : 'home.loadingT') + '</h1><p>' + t(noSources ? 'home.welcomeSub' : 'home.loadingSub') + '</p>' +
      (noSources ? '<div class="hero-btns"><div class="btn fx primary" data-a="m3u">' + U.icon('plus') + t('pl.addUrl') + '</div><div class="btn fx" data-a="gh">' + U.icon('github') + t('pl.addGh') + '</div><div class="btn fx" data-a="preset">' + U.icon('list') + t('pl.presets') + '</div></div>' : '');
    zone = new UI.FocusZone(c, { onEnter: function (b) {
      var a = b.getAttribute('data-a');
      if (a === 'm3u') Playlists.addUrl(); else if (a === 'gh') Playlists.addGithub(); else Playlists.presets();
    } });
  }

  function currentItem() { var row = rows[r]; if (!row) return null; var x = row.items[cols[r]]; return x && x.item ? Lib.resolve(x.item) : x; }

  var heroT;
  function hero(it) {
    clearTimeout(heroT);
    heroT = setTimeout(function () {
      if (!it || !el) return;
      var bg = U.$('.hero-bg', el);
      bg.style.backgroundImage = it.logo ? 'url("' + it.logo.replace(/"/g, '%22') + '")' : '';
      bg.className = 'hero-bg' + (it.type === 'live' ? ' logo' : '');
      var nn = it.type === 'live' ? EPG.nowNext(it) : null;
      var type = { live: t('lib.live'), movie: t('lib.movie'), show: t('lib.series'), series: t('lib.episode') }[it.type] || '';
      var meta = '<span class="pill">' + type + '</span>' + (it.group ? '<span>' + U.esc(it.group) + '</span>' : '') +
        (it.type === 'show' ? '<span>' + t('series.seasons', (it.seasons || []).length) + ' · ' + t('series.count', it.count) + '</span>' : '') +
        (it.num ? '<span>#' + it.num + '</span>' : '');
      var desc = nn && nn.now ? '<b>' + U.esc(nn.now.t) + '</b> ' + U.hhmm(nn.now.s) + '–' + U.hhmm(nn.now.e) + (nn.now.d ? '<br>' + U.esc(nn.now.d) : '') : '';
      U.$('.hero-c', el).innerHTML = '<div class="hero-meta">' + meta + '</div><h1>' + U.esc(it.se ? it.se.show : it.name) + '</h1>' + (desc ? '<p>' + desc + '</p>' : '') +
        '<div class="hero-hint">' + U.icon('play') + t('home.hint') + '</div>';
    }, 120);
  }

  function paint(active) {
    if (!el) return;
    var rowsEl = U.$$('.row', el);
    rowsEl.forEach(function (re, i) {
      re.classList.toggle('cur', i === r);
      var row = rows[i], step = STEP[row.kind];
      var strip = U.$('.strip-in', re), cards = strip.children;
      for (var j = 0; j < cards.length; j++) cards[j].classList.toggle('focus', active && mode === 'rows' && i === r && j === cols[i]);
      var vis = Math.floor(1700 / step), first = U.clamp(cols[i] - 1, 0, Math.max(0, row.items.length - vis));
      strip.style.transform = 'translate3d(' + (-first * step) + 'px,0,0)';
    });
    var cur = rowsEl[r];
    if (cur) U.$('.rows-in', el).style.transform = 'translate3d(0,' + (-cur.offsetTop) + 'px,0)';
  }

  function onKey(k) {
    if (mode === 'hero') {
      if (k === 'down' && rows.length) { mode = 'rows'; zone.blur(); paint(true); return true; }
      return zone ? zone.onKey(k) : false;
    }
    var row = rows[r]; if (!row) return false;
    if (k === 'left') { if (cols[r] === 0) return false; cols[r]--; }
    else if (k === 'right') { if (cols[r] >= row.items.length - 1) return true; cols[r]++; }
    else if (k === 'up') { if (r === 0) { if (zone && U.$('.hero-btns', el)) { mode = 'hero'; paint(false); zone.focus(0); } return true; } r--; }
    else if (k === 'down') { if (r >= rows.length - 1) return true; r++; }
    else if (k === 'enter') { var x = row.items[cols[r]]; App.openItem(x.item ? Lib.resolve(x.item) : x, { list: row.items, resume: !!x.item }); return true; }
    else if (k === 'red' || k === 'yellow') { var it = currentItem(); if (it) { UI.toast(Store.toggleFav(it) ? t('fav.added') : t('fav.removed')); } return true; }
    else return false;
    paint(true); hero(currentItem());
    return true;
  }

  return {
    mount: mount, onKey: onKey,
    enter: function () { if (mode === 'hero' && zone) zone.focus(0); else paint(true); },
    leave: function () { if (zone) zone.blur(); paint(false); },
    unmount: function () { el = null; zone = null; }
  };
})();

/* =====================================================================
 * CANLI TV - gruplar | kanallar | önizleme + EPG
 * ===================================================================== */
Screens.live = (function () {
  var el, gGrid, cGrid, focus = 'channels', groups = [], numBuf = '', numT, pvTimer;

  function mount(view) {
    view.innerHTML = '<div class="cols live">' +
      '<div class="col groups"><div class="col-h">' + U.icon('folder') + t('live.groups') + '</div><div class="list g-list"></div></div>' +
      '<div class="col chans"><div class="col-h"><span class="gname"></span><span class="cnt"></span></div><div class="list c-list"></div>' +
      '<div class="keys-hint"><i class="k red"></i>' + t('hint.fav') + '<i class="k num">123</i>' + t('hint.num') + '</div></div>' +
      '<div class="col pv"><div class="pv-video"><div class="pv-hint">' + U.icon('play') + '<span>' + t('live.previewHint') + '</span></div><div class="pv-spin"></div></div><div class="pv-info"></div></div>' +
      '<div class="numbox"></div></div>';
    el = view.firstChild;
    if (!Lib.get().live.length) { U.$('.chans .list', el).innerHTML = emptyState(t('live.empty')); }
    groups = specialGroups('live');
    gGrid = new UI.VGrid(U.$('.g-list', el), { rowH: 70, gap: 6, render: Card.groupRow, onFocus: function () { clearTimeout(gT); gT = setTimeout(loadGroup, 220); }, onEnter: function () { loadGroup(); setFocus('channels'); } });
    cGrid = new UI.VGrid(U.$('.c-list', el), { rowH: 92, gap: 6, render: chRow, onFocus: function (it) { info(it); }, onEnter: enter, empty: t('live.noChan') });
    gGrid.setItems(groups);
    // Son izlenen kanal grubunu ve kanalı seç
    var last = Store.lastChannel(), lastIt = last && Lib.get().byId[last];
    if (lastIt) {
      var gi = groups.findIndex(function (g) { return !g.fav && g.items.indexOf(lastIt) >= 0 && g.name === lastIt.group; });
      gGrid.idx = gi >= 0 ? gi : 0;
    }
    loadGroup(lastIt);
    setFocus(Lib.get().live.length ? 'channels' : 'groups', true);
    document.body.classList.add('preview');
    if (Player.item() && Player.item().type === 'live' && Player.state() !== 'idle') Player.setRect(pvRect());
  }
  var gT;

  function loadGroup(selectIt) {
    var g = groups[gGrid.idx]; if (!g) return;
    U.$('.gname', el).textContent = g.name;
    U.$('.cnt', el).textContent = t('live.count', g.items.length);
    cGrid.setItems(g.items);
    var target = selectIt || Player.item();
    if (target) { var i = g.items.indexOf(target); if (i < 0) i = g.items.findIndex(function (x) { return x.id === target.id; }); if (i >= 0) cGrid.idx = i; cGrid.render(); }
    info(cGrid.current());
  }

  function chRow(it) {
    var nn = EPG.nowNext(it), playing = Player.item() && Player.item().id === it.id;
    var pct = nn && nn.now ? U.clamp((Date.now() - nn.now.s) / (nn.now.e - nn.now.s) * 100, 0, 100) : 0;
    return '<div class="ch-row' + (playing ? ' playing' : '') + '">' + (S.get('ui.numbers') ? '<span class="num">' + (it.num || '') + '</span>' : '') +
      '<div class="logo">' + UI.poster(it) + '</div><div class="meta"><div class="nm">' + U.esc(it.name) + '</div>' +
      (nn && nn.now ? '<div class="ep">' + U.esc(nn.now.t) + '</div><div class="mini-bar"><b style="width:' + pct + '%"></b></div>' : '<div class="ep dim">' + U.esc(it.group) + '</div>') +
      '</div>' + (Store.isFav(it.id) ? '<i class="star">' + U.icon('star') + '</i>' : '') + (playing ? '<i class="eq"><b></b><b></b><b></b></i>' : '') + '</div>';
  }

  function info(it) {
    var box = U.$('.pv-info', el); if (!box) return;
    if (!it) { box.innerHTML = ''; return; }
    var nn = EPG.nowNext(it);
    var h = '<div class="pv-head"><div class="pv-logo">' + UI.poster(it) + '</div><div><div class="pv-num">' + (it.num ? t('live.channel') + ' ' + it.num : '') + '</div><h2>' + U.esc(it.name) + '</h2><div class="pv-grp">' + U.esc(it.group) + '</div></div></div>';
    if (nn) {
      if (nn.now) {
        var pct = U.clamp((Date.now() - nn.now.s) / (nn.now.e - nn.now.s) * 100, 0, 100);
        h += '<div class="epg-now"><div class="lbl">' + t('epg.now') + ' · ' + U.hhmm(nn.now.s) + ' – ' + U.hhmm(nn.now.e) + '</div><div class="t">' + U.esc(nn.now.t) + '</div><div class="bar"><b style="width:' + pct + '%"></b></div>' +
          (nn.now.d ? '<div class="d">' + U.esc(nn.now.d) + '</div>' : '') + '</div>';
      }
      h += '<div class="epg-list">' + nn.list.filter(function (p) { return !nn.now || p !== nn.now; }).slice(0, 4).map(function (p) {
        return '<div><span>' + U.hhmm(p.s) + '</span>' + U.esc(p.t) + '</div>';
      }).join('') + '</div>';
    } else h += '<div class="epg-none">' + U.icon('epg') + t('epg.none') + '</div>';
    box.innerHTML = h;
  }

  function pvRect() { return App.stageRect(U.$('.pv-video', el)); }

  function enter(it) {
    if (!it) return;
    var cur = Player.item();
    if (!S.get('ui.preview') || (cur && cur.id === it.id && Player.state() !== 'idle' && Player.state() !== 'error')) {
      PlayerUI.open(it, { list: cGrid.items, onExit: function () { if (el) { Player.setRect(pvRect()); cGrid.refreshAll(); } } });
      return;
    }
    U.$('.pv-video', el).classList.add('on');
    Player.play(it, { rect: pvRect() });
    Store.lastChannel(it.id);
    Store.pushHistory(it, 0, 0);
    setTimeout(function () { if (cGrid) cGrid.refreshAll(); }, 50);
  }

  function setFocus(f, silent) {
    focus = f;
    gGrid.setActive(f === 'groups');
    cGrid.setActive(f === 'channels');
    el.classList.toggle('f-groups', f === 'groups');
  }

  function jumpNum(d) {
    numBuf += d; var box = U.$('.numbox', el); box.textContent = numBuf; box.classList.add('show');
    clearTimeout(numT);
    numT = setTimeout(function () {
      var n = +numBuf; numBuf = ''; box.classList.remove('show');
      var it = Lib.byNum(n); if (!it) { UI.toast(t('live.noNum', n)); return; }
      gGrid.go(0); loadGroup(it); setFocus('channels'); enter(it);
    }, 1400);
  }

  function onKey(k) {
    if (/^\d$/.test(k)) { jumpNum(k); return true; }
    if (k === 'red' || k === 'yellow') {
      var it = cGrid.current(); if (it) { UI.toast(Store.toggleFav(it) ? t('fav.added') : t('fav.removed')); cGrid.refreshItem(cGrid.idx); } return true;
    }
    if (focus === 'groups') {
      if (k === 'right') { setFocus('channels'); return true; }
      return gGrid.onKey(k);
    }
    if (k === 'left' || k === 'back') { setFocus('groups'); return true; }
    if (k === 'right') return true;
    if (k === 'chup' || k === 'chdown') return cGrid.onKey(k === 'chup' ? 'up' : 'down');
    return cGrid.onKey(k) || ['up', 'down'].indexOf(k) >= 0;
  }

  // EPG yüklendiğinde listeyi tazele
  Lib.onUpdate(function (e) { if (e.type === 'epg' && el && cGrid) { cGrid.refreshAll(); info(cGrid.current()); } });
  Player.on('state', function (s) { if (el) { var v = U.$('.pv-video', el); if (v) { v.classList.toggle('loading', s === 'loading'); v.classList.toggle('err', s === 'error'); } } });

  return {
    mount: mount, onKey: onKey,
    enter: function () { setFocus(focus); },
    leave: function () { gGrid.setActive(false); cGrid.setActive(false); },
    unmount: function () {
      document.body.classList.remove('preview');
      if (!PlayerUI.isOpen()) Player.stop();
      el = null;
    }
  };
})();

/* =====================================================================
 * FİLMLER / DİZİLER - gruplar | afiş ızgarası
 * ===================================================================== */
function VodScreen(type) {
  var el, gGrid, grid, focus = 'grid', groups = [];
  function cols() { return { S: 7, M: 6, L: 5 }[S.get('ui.cards')] || 6; }

  function mount(view) {
    var c = cols();
    view.innerHTML = '<div class="cols vod"><div class="col groups"><div class="col-h">' + U.icon(type === 'movie' ? 'movie' : 'series') + t(type === 'movie' ? 'nav.movies' : 'nav.series') + '</div><div class="list g-list"></div></div>' +
      '<div class="col gridcol"><div class="col-h big"><span class="gname"></span><span class="cnt"></span></div><div class="list p-grid"></div></div></div>';
    el = view.firstChild;
    var listEl = U.$('.p-grid', el);
    var cw = (1920 - 110 - 360 - 100 - 44 - 28 * (c - 1)) / c;
    groups = specialGroups(type);
    gGrid = new UI.VGrid(U.$('.g-list', el), { rowH: 70, gap: 6, render: Card.groupRow, onFocus: function () { clearTimeout(tm); tm = setTimeout(loadGroup, 200); }, onEnter: function () { loadGroup(); setFocus('grid'); } });
    grid = new UI.VGrid(listEl, { cols: c, pad: 22, rowH: Math.round(cw * 1.5 + 74), gap: 28, anchor: 0, render: Card.poster, onEnter: function (it) { App.openItem(it, { list: grid.items }); }, empty: t(type === 'movie' ? 'vod.noMovies' : 'vod.noSeries') });
    gGrid.setItems(groups);
    loadGroup();
    var has = (type === 'movie' ? Lib.get().movie : Lib.get().series).length;
    if (!has) listEl.innerHTML = emptyState(t(type === 'movie' ? 'vod.noMovies' : 'vod.noSeries'));
    setFocus(has ? 'grid' : 'groups');
  }
  var tm;
  function loadGroup() {
    var g = groups[gGrid.idx]; if (!g || !el) return;
    U.$('.gname', el).textContent = g.name;
    U.$('.cnt', el).textContent = type === 'movie' ? t('vod.countM', g.items.length) : t('vod.countS', g.items.length);
    grid.setItems(g.items);
  }
  function setFocus(f) { focus = f; gGrid.setActive(f === 'groups'); grid.setActive(f === 'grid'); }
  function onKey(k) {
    if (k === 'red' || k === 'yellow') { var it = grid.current(); if (it) { UI.toast(Store.toggleFav(it) ? t('fav.added') : t('fav.removed')); grid.refreshItem(grid.idx); } return true; }
    if (focus === 'groups') { if (k === 'right') { setFocus('grid'); return true; } return gGrid.onKey(k); }
    if (k === 'back') { setFocus('groups'); return true; }
    if (grid.onKey(k)) return true;
    if (k === 'left') { setFocus('groups'); return true; }
    return k === 'up' || k === 'down' || k === 'right';
  }
  return {
    mount: mount, onKey: onKey,
    enter: function () { setFocus(focus); }, leave: function () { gGrid.setActive(false); grid.setActive(false); },
    refresh: function () { if (grid) grid.refreshAll(); },
    unmount: function () { el = null; }
  };
}
Screens.movies = VodScreen('movie');
Screens.series = VodScreen('series');

/* =====================================================================
 * ARAMA
 * ===================================================================== */
Screens.search = (function () {
  var el, zone, grid, focus = 'top', filter = 'all', q = '', results = [];
  function mount(view) {
    view.innerHTML = '<div class="search"><div class="s-top"><div class="s-box">' + U.icon('search') + '<input class="fx s-in" type="text" spellcheck="false" autocomplete="off" placeholder="' + t('search.ph') + '"></div>' +
      '<div class="chips">' + ['all', 'live', 'movie', 'show'].map(function (f) { return '<div class="chip fx' + (f === filter ? ' on' : '') + '" data-f="' + f + '">' + t('search.f.' + f) + '</div>'; }).join('') + '</div></div>' +
      '<div class="s-res"></div></div>';
    el = view.firstChild;
    var inp = U.$('.s-in', el); inp.value = q;
    zone = new UI.FocusZone(U.$('.s-top', el), { onEnter: function (e) {
      if (e.hasAttribute('data-f')) { filter = e.getAttribute('data-f'); U.$$('.chip', el).forEach(function (c) { c.classList.toggle('on', c === e); }); run(); }
    } });
    var cw = (1920 - 110 - 100 - 44 - 28 * 6) / 7;
    grid = new UI.VGrid(U.$('.s-res', el), { cols: 7, pad: 22, rowH: Math.round(cw * 1.5 + 74), gap: 28, anchor: 0, render: Card.poster, onEnter: function (it) { App.openItem(it, { list: grid.items }); }, empty: t('search.none') });
    inp.addEventListener('input', U.debounce(function () { q = inp.value; run(); }, 350));
    inp.addEventListener('keydown', function (e) {
      if (e.keyCode === 13 || e.keyCode === 65376 || e.keyCode === 40) { e.preventDefault(); inp.blur(); q = inp.value; run(); if (results.length) setFocus('grid'); }
      else if (e.keyCode === 65385 || e.keyCode === 10009 || e.keyCode === 27) { e.preventDefault(); inp.blur(); }
      e.stopPropagation();
    });
    run();
    setFocus('top');
  }
  function run() {
    results = Lib.search(q).filter(function (it) { return filter === 'all' || it.type === filter; });
    grid.setItems(results);
    U.$('.s-res', el).classList.toggle('blank', !q);
  }
  function setFocus(f) { focus = f; grid.setActive(f === 'grid'); if (f === 'top') zone.refocus(); else zone.blur(); }
  function onKey(k) {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return true;
    if (focus === 'top') {
      if (k === 'down') { if (results.length) setFocus('grid'); return true; }
      if (k === 'back') return false;
      return zone.onKey(k);
    }
    if (k === 'back') { setFocus('top'); return true; }
    if (grid.onKey(k)) return true;
    if (k === 'up') { setFocus('top'); return true; }
    return k !== 'left';
  }
  return { mount: mount, onKey: onKey, enter: function () { setFocus(focus); if (focus === 'top' && !q) { var si = U.$('.s-in', el); zone.focus(si); setTimeout(function () { if (el && App.current() === 'search' && !UI.count()) UI.openIME(si); }, 200); } }, leave: function () { zone.blur(); grid.setActive(false); }, unmount: function () { el = null; } };
})();

/* =====================================================================
 * LİSTELER - M3U ve GitHub kaynak yönetimi
 * ===================================================================== */
var Playlists = (function () {
  var PRESETS = [
    { name: 'iptv-org · Türkiye', url: 'https://iptv-org.github.io/iptv/countries/tr.m3u', sub: 'TR' },
    { name: 'iptv-org · Haber', url: 'https://iptv-org.github.io/iptv/categories/news.m3u' },
    { name: 'iptv-org · Spor', url: 'https://iptv-org.github.io/iptv/categories/sports.m3u' },
    { name: 'iptv-org · Belgesel', url: 'https://iptv-org.github.io/iptv/categories/documentary.m3u' },
    { name: 'iptv-org · Çocuk', url: 'https://iptv-org.github.io/iptv/categories/kids.m3u' },
    { name: 'iptv-org · Müzik', url: 'https://iptv-org.github.io/iptv/categories/music.m3u' },
    { name: 'iptv-org · Film kanalları', url: 'https://iptv-org.github.io/iptv/categories/movies.m3u' },
    { name: 'iptv-org · Tüm dünya', url: 'https://iptv-org.github.io/iptv/index.m3u', sub: '10.000+' },
    { name: 'Free-TV / IPTV', url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8', sub: 'GitHub' },
    { name: 'GitHub: iptv-org/iptv ' + '(tara)', gh: 'iptv-org/iptv', sub: 'GitHub' }
  ];

  function nameFromUrl(u) {
    try { var p = u.split('?')[0].split('/'); var f = decodeURIComponent(p.pop() || p.pop()); return f.replace(/\.(m3u8?|txt)$/i, '') || p[2]; } catch (e) { return 'Liste'; }
  }

  function addAndLoad(src) {
    var s = Store.addSource(src);
    UI.toast(t('pl.loading', s.name), 4000);
    Lib.load(true, s.id).then(function () {
      var cur = Store.sources().filter(function (x) { return x.id === s.id; })[0];
      if (cur && cur.error) UI.alert(cur.error, t('pl.loadErr'));
      else UI.toast(t('pl.loaded', cur ? cur.count || 0 : 0));
    });
  }

  function addUrl(prefill) {
    UI.input({
      title: t('pl.addUrl'), desc: t('pl.addUrlDesc'), placeholder: 'http://ornek.com/liste.m3u', value: prefill || '',
      chips: [{ label: 'http://', value: 'http://' }, { label: 'https://', value: 'https://' }, { label: '.m3u', value: '.m3u', append: true }, { label: '.m3u8', value: '.m3u8', append: true }, { label: '/', value: '/', append: true }],
      onDone: function (v) {
        if (!v) return;
        var gp = GH.parse(v);
        if (gp && !gp.file && gp.owner && !/\.(m3u8?)(\?|$)/i.test(v)) { scanRepo(gp); return; }
        var url = gp && gp.file ? gp.file : GH.normalizeUrl(v);
        addAndLoad({ type: 'url', url: url, name: nameFromUrl(url) });
      }
    });
  }

  function addGithub(prefill) {
    UI.input({
      title: t('pl.addGh'), desc: t('pl.addGhDesc'), placeholder: 'kullanici/depo', value: prefill || '',
      chips: [{ label: 'github.com/', value: 'https://github.com/' }, { label: 'iptv-org/iptv', value: 'iptv-org/iptv' }, { label: 'Free-TV/IPTV', value: 'Free-TV/IPTV' }],
      onDone: function (v) {
        if (!v) return;
        var gp = GH.parse(v);
        if (!gp) { UI.alert(t('gh.bad')); return; }
        if (gp.file) { addAndLoad({ type: 'url', url: gp.file, name: nameFromUrl(gp.file) }); return; }
        scanRepo(gp);
      }
    });
  }

  function scanRepo(gp, existing) {
    UI.toast(t('gh.scanning', gp.owner + '/' + gp.repo), 6000);
    GH.scan(gp).then(function (res) {
      document.getElementById('toast').classList.remove('show');
      if (!res.files.length) { UI.alert(t('gh.nofiles')); return; }
      pickFiles(gp, res, existing);
    }, function (e) { UI.alert(e.message, t('gh.err')); });
  }

  // Depodaki dosyalardan seçim (çoklu)
  function pickFiles(gp, res, existing) {
    var chosen = {};
    (existing ? existing.gh.paths : res.files.length <= 3 ? res.files.map(function (f) { return f.path; }) : []).forEach(function (p) { chosen[p] = 1; });
    var el = UI.modal('<div class="m-title">' + U.icon('github') + U.esc(gp.owner + '/' + gp.repo) + '</div><div class="m-desc">' + t('gh.pick', res.files.length) + ' · ' + U.esc(res.branch) + '</div>' +
      '<div class="m-btns top"><div class="btn fx" data-a="all">' + t('gh.all') + '</div><div class="btn fx" data-a="none">' + t('gh.none') + '</div><div class="btn fx primary" data-a="ok">' + t('gh.add') + ' <b class="n"></b></div></div>' +
      '<div class="m-list scroll files">' + res.files.map(function (f, i) {
        return '<div class="m-opt fx file" data-i="' + i + '"><i class="cb">' + U.icon('check') + '</i><span class="lbl">' + U.esc(f.path) + '</span><span class="sub">' + (f.size ? Math.max(1, Math.round(f.size / 1024)) + ' KB' : '') + '</span></div>';
      }).join('') + '</div>', 'wide tall');
    function draw() {
      U.$$('.file', el).forEach(function (n) { n.classList.toggle('on', !!chosen[res.files[+n.getAttribute('data-i')].path]); });
      U.$('.n', el).textContent = '(' + Object.keys(chosen).length + ')';
    }
    var z = new UI.FocusZone(el, { onEnter: function (e) {
      var a = e.getAttribute('data-a');
      if (a === 'all') res.files.forEach(function (f) { chosen[f.path] = 1; });
      else if (a === 'none') chosen = {};
      else if (a === 'ok') {
        var paths = res.files.filter(function (f) { return chosen[f.path]; }).map(function (f) { return f.path; });
        if (!paths.length) { UI.toast(t('gh.choose')); return; }
        UI.pop(layer);
        var gh = { owner: gp.owner, repo: gp.repo, branch: res.branch, paths: paths };
        if (existing) { Store.updateSource(existing.id, { gh: gh }); Lib.load(true, existing.id).then(function () { App.refresh(); }); }
        else addAndLoad({ type: 'github', gh: gh, name: gp.owner + '/' + gp.repo + (paths.length === 1 ? ' · ' + nameFromUrl(paths[0]) : '') });
        return;
      } else { var p = res.files[+e.getAttribute('data-i')].path; if (chosen[p]) delete chosen[p]; else chosen[p] = 1; }
      draw();
    } });
    var layer = UI.push({ el: el, onKey: function (k) { if (k === 'back') { UI.pop(layer); return true; } return z.onKey(k) || true; } });
    draw(); z.focus(U.$('[data-a=ok]', el), true);
  }

  function presets() {
    var list = (window.NOVA_DEFAULTS || []).concat(PRESETS.filter(function (p) { return !(window.NOVA_DEFAULTS || []).some(function (d) { return d.url === p.url; }); }));
    UI.select({
      title: t('pl.presets'), desc: t('pl.presetsDesc'),
      options: list.map(function (p, i) { return { label: p.name, sub: p.sub || '', value: i, icon: p.gh ? 'github' : 'list' }; }),
      onSelect: function (i) {
        var p = list[i];
        if (p.gh) { scanRepo(GH.parse(p.gh)); return; }
        if (Store.sources().some(function (s) { return s.url === p.url; })) { UI.toast(t('pl.exists')); return; }
        addAndLoad({ type: 'url', url: p.url, name: p.name, kind: p.kind || 'auto' });
      }
    });
  }

  function actions(src, after) {
    var kinds = ['auto', 'live', 'movie', 'series'];
    UI.select({
      title: src.name, desc: src.type === 'github' ? src.gh.owner + '/' + src.gh.repo + ' · ' + src.gh.paths.length + ' ' + t('pl.files') : src.url,
      options: [
        { label: t('pl.refresh'), value: 'refresh', icon: 'refresh' },
        { label: src.enabled ? t('pl.disable') : t('pl.enable'), value: 'toggle', icon: 'check' },
        { label: t('pl.kind'), sub: t('kind.' + (src.kind || 'auto')), value: 'kind', icon: 'movie' },
        { label: t('pl.rename'), value: 'rename', icon: 'menu' },
        src.type === 'github' ? { label: t('pl.ghFiles'), value: 'ghfiles', icon: 'github' } : { label: t('pl.editUrl'), value: 'url', icon: 'code' },
        { label: t('pl.up'), value: 'up', icon: 'prev' },
        { label: t('pl.down'), value: 'down', icon: 'next' },
        { label: t('pl.delete'), value: 'del', icon: 'trash' }
      ],
      onSelect: function (a) {
        if (a === 'refresh') { UI.toast(t('pl.loading', src.name)); Lib.load(true, src.id).then(after); }
        else if (a === 'toggle') { Store.updateSource(src.id, { enabled: !src.enabled }); Lib.load(false).then(after); }
        else if (a === 'kind') UI.select({ title: t('pl.kind'), desc: t('pl.kindDesc'), value: src.kind || 'auto', options: kinds.map(function (k) { return { label: t('kind.' + k), value: k }; }), onSelect: function (k) { Store.updateSource(src.id, { kind: k }); Lib.load(false).then(after); } });
        else if (a === 'rename') UI.input({ title: t('pl.rename'), value: src.name, onDone: function (v) { if (v) { Store.updateSource(src.id, { name: v }); after(); } } });
        else if (a === 'url') UI.input({ title: t('pl.editUrl'), value: src.url, onDone: function (v) { if (v) { Store.updateSource(src.id, { url: GH.normalizeUrl(v) }); Lib.load(true, src.id).then(after); } } });
        else if (a === 'ghfiles') scanRepo({ owner: src.gh.owner, repo: src.gh.repo, branch: src.gh.branch }, src);
        else if (a === 'up' || a === 'down') { Store.moveSource(src.id, a === 'up' ? -1 : 1); Lib.load(false).then(after); }
        else if (a === 'del') UI.confirm(t('pl.delConfirm', src.name), function () { Store.removeSource(src.id); Lib.load(false).then(after); }, { focusNo: true });
      }
    });
  }

  return { addUrl: addUrl, addGithub: addGithub, presets: presets, actions: actions, scanRepo: scanRepo };
})();

Screens.playlists = (function () {
  var el, zone;
  function remoteHelp() {
    var st = Remote.status();
    UI.select({
      title: t('pl.remote'),
      desc: Remote.url() ? t('pl.remoteHelp', Remote.editUrl()) : t('pl.remoteOff'),
      options: [
        { label: t('set.remoteSync'), sub: st.ts ? (st.error ? st.error : t('set.remoteOk', st.count)) : '', value: 'sync', icon: 'refresh' },
        { label: t('pl.remoteFormat1'), value: 'x1', icon: 'info', disabled: true },
        { label: t('pl.remoteFormat2'), value: 'x2', icon: 'info', disabled: true },
        { label: t('pl.remoteFormat3'), value: 'x3', icon: 'info', disabled: true }
      ],
      onSelect: function (v) {
        if (v !== 'sync') return;
        UI.toast(t('set.remoteSyncing'));
        Remote.sync(10000).then(function (r) { UI.toast(r.error ? t('set.remoteErr', r.error) : t('set.remoteOk', r.count || 0)); Lib.load(false); });
      }
    });
  }
  function ago(ts) {
    if (!ts) return t('pl.never');
    var m = Math.round((Date.now() - ts) / 60000);
    return m < 1 ? t('time.now') : m < 60 ? t('time.min', m) : m < 1440 ? t('time.hour', Math.round(m / 60)) : t('time.day', Math.round(m / 1440));
  }
  function mount(view) {
    var srcs = Store.sources(), d = Lib.get();
    view.innerHTML = '<div class="page scroll"><div class="page-h"><h1>' + t('nav.playlists') + '</h1><p>' + t('pl.sub') + '</p></div>' +
      '<div class="actions">' +
      '<div class="tile fx" data-a="url">' + U.icon('plus') + '<b>' + t('pl.addUrl') + '</b><span>' + t('pl.addUrlS') + '</span></div>' +
      '<div class="tile fx" data-a="gh">' + U.icon('github') + '<b>' + t('pl.addGh') + '</b><span>' + t('pl.addGhS') + '</span></div>' +
      '<div class="tile fx" data-a="preset">' + U.icon('list') + '<b>' + t('pl.presets') + '</b><span>' + t('pl.presetsS') + '</span></div>' +
      '<div class="tile fx" data-a="remote">' + U.icon('github') + '<b>' + t('pl.remote') + '</b><span>' + t('pl.remoteS') + '</span></div>' +
      '<div class="tile fx" data-a="reload">' + U.icon('refresh') + '<b>' + t('pl.reloadAll') + '</b><span>' + t('pl.stats', d.live.length, d.movie.length, d.series.length) + '</span></div></div>' +
      '<div class="sec-h">' + t('pl.mine') + ' (' + srcs.length + ')</div>' +
      (srcs.length ? '<div class="src-list">' + srcs.map(function (s) {
        return '<div class="src fx' + (s.enabled ? '' : ' off') + (s.error ? ' bad' : '') + '" data-id="' + s.id + '"><div class="src-ic">' + U.icon(s.type === 'github' ? 'github' : 'list') + '</div>' +
          '<div class="src-m"><b>' + U.esc(s.name) + '</b><span>' + U.esc(s.type === 'github' ? s.gh.owner + '/' + s.gh.repo + ' · ' + s.gh.paths.length + ' ' + t('pl.files') : s.url) + '</span>' +
          (s.error ? '<em>' + U.icon('info') + U.esc(s.error) + '</em>' : '') + '</div>' +
          '<div class="src-r">' + (s.remote ? '<span class="pill dim">listeler.txt</span>' : '') + '<span class="pill">' + t('kind.' + (s.kind || 'auto')) + '</span><b>' + (s.count || 0) + '</b><small>' + t('pl.items') + ' · ' + ago(s.updated) + '</small>' +
          (!s.enabled ? '<span class="pill dim">' + t('pl.disabled') + '</span>' : '') + '</div></div>';
      }).join('') + '</div>' : '<div class="hint-box">' + t('pl.none') + '</div>') + '</div>';
    el = view.firstChild;
    zone = new UI.FocusZone(el, { onEnter: function (e) {
      var a = e.getAttribute('data-a');
      if (a === 'url') Playlists.addUrl();
      else if (a === 'gh') Playlists.addGithub();
      else if (a === 'preset') Playlists.presets();
      else if (a === 'remote') remoteHelp();
      else if (a === 'reload') { UI.toast(t('pl.reloading'), 4000); Lib.load(true).then(function () { UI.toast(t('pl.reloaded')); }); }
      else { var s = Store.sources().filter(function (x) { return x.id === e.getAttribute('data-id'); })[0]; if (s) Playlists.actions(s, function () { App.refresh(); }); }
    } });
  }
  return {
    mount: mount,
    onKey: function (k) { if (k === 'back') return false; var r = zone.onKey(k); return r || k !== 'left'; },
    enter: function () { zone.refocus(); }, leave: function () { zone.blur(); }, unmount: function () { el = null; },
    keepFocus: function () { return zone && zone.cur ? (zone.cur.getAttribute('data-id') || zone.cur.getAttribute('data-a')) : null; },
    restoreFocus: function (key) { if (!key || !el) return; var n = U.$('[data-id="' + key + '"],[data-a="' + key + '"]', el); if (n) zone.focus(n, true); }
  };
})();

/* =====================================================================
 * DETAY SAYFALARI (film / dizi)
 * ===================================================================== */
var Details = (function () {
  function page(it, inner) {
    var bg = it.logo ? ' style="background-image:url(&quot;' + U.esc(it.logo) + '&quot;)"' : '';
    var el = document.createElement('div');
    el.className = 'detail';
    el.innerHTML = '<div class="d-bg"' + bg + '></div><div class="d-shade"></div><div class="d-c">' + inner + '</div>';
    document.getElementById('overlay').appendChild(el);
    return el;
  }

  function movie(it) {
    var prog = Store.getProgress(it.id);
    var canResume = prog && prog.pos > 30 && prog.dur && prog.pos < prog.dur * 0.95;
    var el = page(it, '<div class="d-poster">' + UI.poster(it) + '</div><div class="d-info"><div class="hero-meta"><span class="pill">' + t('lib.movie') + '</span><span>' + U.esc(it.group) + '</span></div>' +
      '<h1>' + U.esc(it.name) + '</h1>' + (canResume ? '<div class="d-prog"><div class="pbar"><b style="width:' + (prog.pos / prog.dur * 100) + '%"></b></div><span>' + U.fmtTime(prog.pos) + ' / ' + U.fmtTime(prog.dur) + '</span></div>' : '') +
      '<div class="d-btns"><div class="btn fx primary big" data-a="play">' + U.icon('play') + (canResume ? t('vod.resume') : t('vod.play')) + '</div>' +
      (canResume ? '<div class="btn fx big" data-a="restart">' + U.icon('refresh') + t('vod.restart') + '</div>' : '') +
      '<div class="btn fx big fav-b" data-a="fav">' + U.icon('star') + '<span>' + (Store.isFav(it.id) ? t('fav.remove') : t('fav.add')) + '</span></div></div>' +
      '<div class="d-tech">' + U.esc(it.url.split('?')[0].split('.').pop().toUpperCase().slice(0, 5)) + '</div></div>');
    var z = new UI.FocusZone(el, { onEnter: function (b) {
      var a = b.getAttribute('data-a');
      if (a === 'play') { App.playVod(it, { start: canResume ? prog.pos : 0, noAsk: true }); }
      else if (a === 'restart') App.playVod(it, { start: 0, noAsk: true });
      else if (a === 'fav') { var on = Store.toggleFav(it); U.$('span', b).textContent = on ? t('fav.remove') : t('fav.add'); UI.toast(on ? t('fav.added') : t('fav.removed')); }
    } });
    var layer = UI.push({ el: el, onKey: function (k) { if (k === 'back') { UI.pop(layer); App.refreshSoft(); return true; } return z.onKey(k) || true; } });
    z.focus(0, true);
  }

  function series(sr) {
    var flatNext = nextUp(sr);
    var el = page(sr, '<div class="s-wrap"><div class="s-left"><div class="d-poster sm">' + UI.poster(sr) + '</div>' +
      '<h1>' + U.esc(sr.name) + '</h1><div class="hero-meta"><span class="pill">' + t('lib.series') + '</span><span>' + t('series.seasons', sr.seasons.length) + ' · ' + t('series.count', sr.count) + '</span></div>' +
      '<div class="s-nav scroll">' + (flatNext ? '<div class="btn fx primary" data-a="next">' + U.icon('play') + U.esc(flatNext.label) + '</div>' : '') +
      '<div class="btn fx fav-b" data-a="fav">' + U.icon('star') + '<span>' + (Store.isFav(sr.id) ? t('fav.remove') : t('fav.add')) + '</span></div>' +
      sr.seasons.map(function (s, i) { return '<div class="season fx" data-s="' + i + '">' + t('series.season', s.n) + '<small>' + t('series.count', s.eps.length) + '</small></div>'; }).join('') +
      '</div></div><div class="s-right"><div class="col-h big"><span class="sname"></span></div><div class="list ep-list"></div></div></div>');
    var cur = 0, focus = 'left';
    var grid = new UI.VGrid(U.$('.ep-list', el), { rowH: 120, gap: 10, render: epRow, onEnter: function (ep) { App.playVod(ep, { list: sr.seasons[cur].eps }); } });
    function epRow(ep) {
      var p = Store.getProgress(ep.id), pct = p && p.dur ? p.pos / p.dur * 100 : 0, done = pct > 95;
      return '<div class="ep-row' + (done ? ' done' : '') + '"><div class="ep-n">' + (ep.se.e ? pad(ep.se.e) : '•') + '</div><div class="ep-art">' + UI.poster(ep) + '</div>' +
        '<div class="ep-m"><b>' + U.esc(ep.name) + '</b><span>' + (p && p.dur ? U.fmtTime(p.pos) + ' / ' + U.fmtTime(p.dur) : t('series.episode', ep.se.e || '')) + '</span>' +
        (pct ? '<div class="pbar"><b style="width:' + pct + '%"></b></div>' : '') + '</div>' + (done ? U.icon('check', 'done-ic') : '') + '</div>';
    }
    function showSeason(i) {
      cur = i; U.$('.sname', el).textContent = t('series.season', sr.seasons[i].n) + ' · ' + t('series.count', sr.seasons[i].eps.length);
      U.$$('.season', el).forEach(function (n) { n.classList.toggle('on', +n.getAttribute('data-s') === i); });
      grid.setItems(sr.seasons[i].eps);
    }
    var z = new UI.FocusZone(U.$('.s-left', el), {
      onFocus: function (n) { if (n.hasAttribute('data-s')) showSeason(+n.getAttribute('data-s')); },
      onEnter: function (b) {
        var a = b.getAttribute('data-a');
        if (a === 'next') App.playVod(flatNext.ep, { list: seasonOf(flatNext.ep).eps });
        else if (a === 'fav') { var on = Store.toggleFav(sr); U.$('span', b).textContent = on ? t('fav.remove') : t('fav.add'); UI.toast(on ? t('fav.added') : t('fav.removed')); }
        else if (b.hasAttribute('data-s')) { setF('right'); }
      }
    });
    function seasonOf(ep) { return sr.seasons.filter(function (s) { return s.eps.indexOf(ep) >= 0; })[0] || sr.seasons[0]; }
    function setF(f) { focus = f; grid.setActive(f === 'right'); if (f === 'left') z.refocus(); else z.blur(); }
    var layer = UI.push({ el: el, onKey: function (k) {
      if (k === 'back') { if (focus === 'right') { setF('left'); return true; } UI.pop(layer); App.refreshSoft(); return true; }
      if (focus === 'left') { if (k === 'right') { setF('right'); return true; } return z.onKey(k) || true; }
      if (grid.onKey(k)) return true;
      if (k === 'left') setF('left');
      return true;
    }, onClose: function () { }, refresh: function () { grid.refreshAll(); } });
    var startS = flatNext ? sr.seasons.indexOf(seasonOf(flatNext.ep)) : 0;
    showSeason(Math.max(0, startS));
    if (flatNext) { var ix = sr.seasons[cur].eps.indexOf(flatNext.ep); if (ix >= 0) { grid.idx = ix; grid.render(); } }
    z.focus(0, true);
  }

  // Devam edilecek bölüm: yarım kalan ya da son izlenenden sonraki
  function nextUp(sr) {
    var flat = []; sr.seasons.forEach(function (s) { flat = flat.concat(s.eps); });
    var best = null, bts = 0;
    flat.forEach(function (ep, i) { var p = Store.getProgress(ep.id); if (p && p.ts > bts) { bts = p.ts; best = { ep: ep, p: p, i: i }; } });
    if (!best) return flat[0] ? { ep: flat[0], label: t('series.start') } : null;
    var unfinished = best.p.dur && best.p.pos < best.p.dur * 0.95;
    var ep = unfinished ? best.ep : flat[best.i + 1];
    if (!ep) return null;
    return { ep: ep, label: (unfinished ? t('vod.resume') : t('series.next')) + ' · S' + pad(ep.se.s) + 'E' + pad(ep.se.e) };
  }

  return { movie: movie, series: series };
})();
