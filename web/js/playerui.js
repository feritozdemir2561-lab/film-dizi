/* Nova TV - tam ekran oynatıcı arayüzü (OSD) */
var PlayerUI = (function () {
  var root = document.getElementById('player');
  var el, layer, item, opts, zone, osdT, tick, bannerT, subT, numBuf = '', numT;
  var seekTarget = null, seekT, sleepAt = 0, lastSave = 0, nextCard = null, chPanel = null, techOn = false;

  function isOpen() { return !!layer; }
  function isLive() { return item && item.type === 'live'; }

  function open(it, o) {
    o = o || {};
    if (layer) close(true);
    item = it; opts = o; seekTarget = null; techOn = false;
    document.body.classList.add('playing');
    root.innerHTML = '<div class="pl">' +
      '<div class="pl-dim"></div><div class="pl-warm"></div>' +
      '<div class="subtitles"><span></span></div>' +
      '<div class="pl-spin"><i></i><span></span></div>' +
      '<div class="pl-flash"></div><div class="pl-err"></div><div class="pl-num"></div><div class="pl-seek"></div>' +
      '<div class="osd"><div class="osd-top"></div><div class="osd-bot"></div></div>' +
      '<div class="banner"></div><div class="tech"></div><div class="next-card"></div></div>';
    el = root.firstChild;
    applyPicture(); applySubStyle();
    layer = UI.push({ el: null, onKey: onKey, player: true });
    var cur = Player.item();
    if (cur && cur.id === it.id && /playing|paused|loading/.test(Player.state())) Player.setRect(null);
    else Player.play(it, { start: o.start || 0 });
    if (isLive()) { Store.lastChannel(it.id); Store.pushHistory(it, 0, 0); }
    buildOSD();
    showOSD(!isLive());
    if (isLive()) banner();
    clearInterval(tick); tick = setInterval(onTick, 1000);
    Player.setAspect(S.get('video.aspect'));
  }

  function close(silent) {
    if (!layer) return;
    saveProgress(true);
    clearInterval(tick); clearTimeout(osdT); clearTimeout(bannerT); clearTimeout(subT); clearTimeout(seekT);
    var l = layer; layer = null; UI.pop(l);
    if (chPanel) { UI.pop(chPanel.layer); chPanel = null; }
    if (nextCard) { clearInterval(nextCard.timer); nextCard = null; }
    root.innerHTML = ''; el = null;
    document.body.classList.remove('playing');
    if (silent) return;
    if (opts.onExit && isLive()) opts.onExit(); else Player.stop();
    if (!isLive()) App.refreshSoft();
  }

  /* ---------- OSD ---------- */
  function btn(a, ic, label, extra) { return '<div class="cb fx' + (extra || '') + '" data-a="' + a + '">' + U.icon(ic) + '<span>' + label + '</span></div>'; }

  function buildOSD() {
    var it = item, live = isLive();
    var ep = it.se ? 'S' + pad2(it.se.s) + ' · E' + pad2(it.se.e) : '';
    U.$('.osd-top', el).innerHTML = '<div class="o-logo">' + UI.poster(it) + '</div><div class="o-t">' +
      (live && it.num ? '<div class="o-num">' + it.num + '</div>' : '') + '<h2>' + U.esc(it.se ? it.se.show : it.name) + '</h2>' +
      '<div class="o-sub">' + (ep ? '<b>' + ep + '</b> ' + U.esc(it.name) : U.esc(it.group || '')) + '</div></div><div class="o-badges"></div>';
    var bot = live ? '<div class="o-epg"></div>' :
      '<div class="prog fx" data-a="prog"><span class="t-cur">00:00</span><div class="bar"><b class="cur"></b><i class="knob"></i></div><span class="t-dur">--:--</span></div>';
    var next = it.type === 'series' && Lib.nextEpisode(it);
    bot += '<div class="ctrls">' +
      (live ? btn('prevch', 'prev', t('pl.prevCh')) : btn('rw', 'back10', '-' + S.get('video.seekStep'))) +
      btn('toggle', 'pause', t('pl.pause'), ' main') +
      (live ? btn('nextch', 'next', t('pl.nextCh')) : btn('ff', 'fwd10', '+' + S.get('video.seekStep'))) +
      '<i class="sep"></i>' +
      (live ? btn('chlist', 'list', t('pl.chlist')) : '') +
      btn('audio', 'audio', t('pl.audio')) + btn('subs', 'subs', t('pl.subs')) + btn('quality', 'hd', t('pl.quality')) +
      btn('aspect', 'aspect', t('pl.aspect')) + (!live ? btn('speed', 'speed', t('pl.speed')) : '') +
      btn('sleep', 'moon', t('pl.sleep')) + btn('fav', 'star', t('pl.fav'), Store.isFav(it.id) ? ' on' : '') + btn('info', 'info', t('pl.info')) +
      (next ? btn('nextep', 'next', t('pl.nextEp')) : '') + '</div>';
    U.$('.osd-bot', el).innerHTML = bot;
    zone = new UI.FocusZone(U.$('.osd', el), { onEnter: osdAction, onDir: function (d, n) {
      if (n && n.getAttribute('data-a') === 'prog' && (d === 'left' || d === 'right')) { seekBy(d === 'right' ? 1 : -1); return true; }
      return false;
    } });
    zone.focus(U.$('[data-a=toggle]', el), true);
    updateState(Player.state()); updateTime(); updateEPG(); badges();
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function showOSD(on) {
    if (!el) return;
    el.classList.toggle('osd-on', on !== false);
    clearTimeout(osdT);
    if (on !== false) {
      if (zone && !zone.cur) zone.focus(U.$('[data-a=toggle]', el), true);
      if (zone) zone.refocus();
      updateTime();
      osdT = setTimeout(function () { if (Player.state() === 'playing' && UI.top() === layer) showOSD(false); }, S.get('ui.osdTimeout') * 1000);
    }
  }
  function osdVisible() { return el && el.classList.contains('osd-on'); }

  function banner() {
    if (!el || !isLive()) return;
    var b = U.$('.banner', el), nn = EPG.nowNext(item);
    b.innerHTML = '<div class="bn-num">' + (item.num || '') + '</div><div class="bn-logo">' + UI.poster(item) + '</div><div class="bn-m"><b>' + U.esc(item.name) + '</b>' +
      (nn && nn.now ? '<span>' + U.hhmm(nn.now.s) + ' – ' + U.hhmm(nn.now.e) + ' · ' + U.esc(nn.now.t) + '</span><div class="mini-bar"><b style="width:' + U.clamp((Date.now() - nn.now.s) / (nn.now.e - nn.now.s) * 100, 0, 100) + '%"></b></div>' : '<span>' + U.esc(item.group) + '</span>') +
      (nn && nn.next ? '<small>' + t('epg.next') + ': ' + U.hhmm(nn.next.s) + ' ' + U.esc(nn.next.t) + '</small>' : '') + '</div><div class="bn-clock">' + U.hhmm(new Date()) + '</div>';
    b.classList.add('show');
    clearTimeout(bannerT); bannerT = setTimeout(function () { b.classList.remove('show'); }, 4500);
  }

  function updateEPG() {
    if (!el || !isLive()) return;
    var box = U.$('.o-epg', el); if (!box) return;
    var nn = EPG.nowNext(item);
    if (!nn || !nn.now) { box.innerHTML = '<div class="live-dot">' + t('lib.live') + '</div>'; return; }
    var pct = U.clamp((Date.now() - nn.now.s) / (nn.now.e - nn.now.s) * 100, 0, 100);
    box.innerHTML = '<div class="live-dot">' + t('lib.live') + '</div><div class="oe-now"><b>' + U.esc(nn.now.t) + '</b><span>' + U.hhmm(nn.now.s) + ' – ' + U.hhmm(nn.now.e) + '</span></div>' +
      '<div class="bar"><b class="cur" style="width:' + pct + '%"></b></div>' + (nn.next ? '<div class="oe-next">' + t('epg.next') + ' · ' + U.hhmm(nn.next.s) + ' ' + U.esc(nn.next.t) + '</div>' : '');
  }

  function updateTime() {
    if (!el || isLive()) return;
    var d = Player.duration(), c = seekTarget != null ? seekTarget : Player.time();
    var p = d ? U.clamp(c / d * 100, 0, 100) : 0;
    var bar = U.$('.prog .cur', el); if (!bar) return;
    bar.style.width = p + '%'; U.$('.prog .knob', el).style.left = p + '%';
    U.$('.t-cur', el).textContent = U.fmtTime(c);
    U.$('.t-dur', el).textContent = d ? U.fmtTime(d) : '--:--';
  }

  function updateState(s) {
    if (!el) return;
    el.classList.toggle('loading', s === 'loading');
    el.classList.toggle('paused', s === 'paused');
    var b = U.$('[data-a=toggle]', el);
    if (b) b.innerHTML = U.icon(s === 'paused' ? 'play' : 'pause') + '<span>' + t(s === 'paused' ? 'pl.play' : 'pl.pause') + '</span>';
    var er = U.$('.pl-err', el);
    if (s !== 'error') er.classList.remove('show'); else el.classList.remove('buffering');
    if (s === 'paused') showOSD(true);
  }

  function badges() {
    if (!el) return;
    var tr = Player.tracks(), v = tr.video, b = [];
    if (v && v.h) b.push(v.h >= 2000 || v.w >= 3800 ? '4K UHD' : v.h >= 1400 ? 'QHD' : v.h >= 1000 ? 'Full HD' : v.h >= 700 ? 'HD' : 'SD');
    if (v && v.codec) b.push(String(v.codec).toUpperCase());
    var a = tr.audio.filter(function (x) { return x.idx === Player.audIdx(); })[0] || tr.audio[0];
    if (a && a.ch) b.push(a.ch >= 6 ? '5.1' : a.ch == 2 ? t('pl.stereo') : a.ch + 'ch');
    if (tr.audio.length > 1) b.push(tr.audio.length + ' ' + t('pl.audioTr'));
    if (tr.text.length) b.push('CC');
    var q = Player.quality(); if (q !== 'auto' && Player.variants().length) b.push(q + 'p');
    U.$('.o-badges', el).innerHTML = b.map(function (x) { return '<i>' + U.esc(x) + '</i>'; }).join('') + '<span class="o-clock">' + U.hhmm(new Date()) + '</span>';
    if (techOn) tech();
  }

  function tech() {
    var tp = U.$('.tech', el); if (!techOn) { tp.classList.remove('show'); return; }
    var tr = Player.tracks(), v = tr.video || {};
    var rows = [
      [t('tech.res'), v.w ? v.w + '×' + v.h : '—'], [t('tech.codec'), v.codec || '—'],
      [t('tech.bitrate'), v.bitrate ? (v.bitrate / 1e6).toFixed(1) + ' Mbps' : '—'],
      [t('tech.engine'), { avplay: 'AVPlay', android: 'ExoPlayer' }[Player.engine()] || 'HTML5'],
      [t('tech.quality'), Player.quality() === 'auto' ? t('o.auto') : Player.quality() + 'p'],
      [t('tech.variants'), Player.variants().map(function (x) { return x.label; }).join(', ') || '—'],
      [t('tech.audio'), tr.audio.map(function (x) { return langName(x.lang) + (x.codec ? ' ' + x.codec : ''); }).join(', ') || '—'],
      [t('tech.subs'), tr.text.map(function (x) { return langName(x.lang); }).join(', ') || '—'],
      [t('tech.host'), (item.url.split('/')[2] || '')]
    ];
    tp.innerHTML = '<h3>' + U.icon('info') + t('pl.info') + '</h3>' + rows.map(function (r) { return '<div><span>' + r[0] + '</span><b>' + U.esc(r[1]) + '</b></div>'; }).join('');
    tp.classList.add('show');
  }

  function langName(l) {
    var m = { tur: 'Türkçe', tr: 'Türkçe', eng: 'English', en: 'English', deu: 'Deutsch', ger: 'Deutsch', de: 'Deutsch', fra: 'Français', fre: 'Français', fr: 'Français', ara: 'العربية', ar: 'العربية', rus: 'Русский', ru: 'Русский', spa: 'Español', es: 'Español', ita: 'Italiano', it: 'Italiano', und: t('pl.unknown') };
    return m[String(l || '').toLowerCase()] || (l ? String(l).toUpperCase() : t('pl.unknown'));
  }

  /* ---------- Eylemler ---------- */
  function osdAction(n) {
    var a = n.getAttribute('data-a');
    showOSD(true);
    switch (a) {
      case 'toggle': Player.toggle(); break;
      case 'rw': seekBy(-1); break;
      case 'ff': seekBy(1); break;
      case 'prog': Player.toggle(); break;
      case 'prevch': zap(-1); break;
      case 'nextch': zap(1); break;
      case 'chlist': channelPanel(); break;
      case 'audio': audioMenu(); break;
      case 'subs': subMenu(); break;
      case 'quality': qualityMenu(); break;
      case 'aspect': aspectMenu(); break;
      case 'speed': speedMenu(); break;
      case 'sleep': sleepMenu(); break;
      case 'fav': var on = Store.toggleFav(item); n.classList.toggle('on', on); UI.toast(on ? t('fav.added') : t('fav.removed')); break;
      case 'info': techOn = !techOn; tech(); break;
      case 'nextep': playNextEp(); break;
    }
  }

  function side(o) { o.side = true; o.leftCloses = false; var l = UI.select(o); return l; }

  function audioMenu() {
    var tr = Player.tracks();
    if (!tr.audio.length) { UI.toast(t('pl.noAudio')); return; }
    side({ title: t('pl.audio'), value: Player.audIdx(), options: tr.audio.map(function (a, i) {
      return { label: langName(a.lang) || (t('pl.track') + ' ' + (i + 1)), sub: [a.codec, a.ch ? (a.ch >= 6 ? '5.1' : a.ch + 'ch') : ''].filter(Boolean).join(' · '), value: a.idx };
    }), onSelect: function (v) { Player.setAudio(v); setTimeout(badges, 500); } });
  }

  function subMenu() {
    var tr = Player.tracks();
    var op = [{ label: t('o.off'), value: -1 }].concat(tr.text.map(function (s, i) { return { label: langName(s.lang) || (t('pl.track') + ' ' + (i + 1)), sub: s.codec || '', value: s.idx }; }));
    op.push({ label: t('pl.subStyle'), value: 'style', icon: 'settings' });
    side({ title: t('pl.subs'), desc: tr.text.length ? '' : t('pl.noSubs'), value: Player.subIdx(), options: op, onSelect: function (v) {
      if (v === 'style') { subStyleMenu(); return; }
      Player.setSubtitle(v);
    } });
  }

  function subStyleMenu() {
    var sizes = ['S', 'M', 'L', 'XL'], cols = ['white', 'yellow', 'cyan', 'green'];
    side({ title: t('pl.subStyle'), options: [
      { label: t('set.subSize'), sub: t({ S: 'o.small', M: 'o.medium', L: 'o.large', XL: 'o.xlarge' }[S.get('sub.size')]), value: 'size' },
      { label: t('set.subColor'), sub: t('c.' + S.get('sub.color')), value: 'color' },
      { label: t('set.subBg'), sub: t('o.' + S.get('sub.bg')), value: 'bg' }
    ], onSelect: function (v) {
      if (v === 'size') S.set('sub.size', sizes[(sizes.indexOf(S.get('sub.size')) + 1) % 4]);
      if (v === 'color') S.set('sub.color', cols[(cols.indexOf(S.get('sub.color')) + 1) % 4]);
      if (v === 'bg') { var b = ['none', 'shadow', 'box']; S.set('sub.bg', b[(b.indexOf(S.get('sub.bg')) + 1) % 3]); }
      applySubStyle(); subStyleMenu();
    } });
  }

  function qualityMenu() {
    var vars = Player.variants(), tr = Player.tracks();
    var cur = tr.video && tr.video.h ? tr.video.w + '×' + tr.video.h : '';
    if (!vars.length) { side({ title: t('pl.quality'), desc: t('pl.singleQ') + (cur ? ' (' + cur + ')' : ''), options: [{ label: t('o.autoBest'), value: 'auto', sub: cur }], value: 'auto', onSelect: function () {} }); return; }
    var op = [{ label: t('o.autoBest'), value: 'auto', sub: t('pl.adaptive') }].concat(vars.filter(function (v) { return v.h; }).map(function (v) {
      return { label: v.label, sub: v.bw ? (v.bw / 1e6).toFixed(1) + ' Mbps' : '', value: String(v.h) };
    }));
    side({ title: t('pl.quality'), desc: cur ? t('pl.nowRes', cur) : '', value: Player.quality(), options: op, onSelect: function (v) { if (v !== Player.quality()) { Player.setQuality(v); UI.toast(t('pl.qChanged')); } } });
  }

  function aspectMenu() {
    var o = [['letter', 'asp.letter'], ['full', 'asp.full'], ['crop', 'asp.crop'], ['origin', 'asp.origin'], ['auto', 'asp.auto']];
    side({ title: t('pl.aspect'), value: Player.currentAspect(), options: o.map(function (x) { return { label: t(x[1]), value: x[0] }; }).concat([
      { label: t('set.dim'), sub: S.get('picture.dim') + '%', value: 'dim', icon: 'moon' }]), onSelect: function (v) {
      if (v === 'dim') { var d = [0, 20, 40, 60]; var i = d.indexOf(S.get('picture.dim')); S.set('picture.dim', d[(i + 1) % d.length]); applyPicture(); aspectMenu(); return; }
      Player.setAspect(v);
    } });
  }

  function speedMenu() {
    side({ title: t('pl.speed'), value: Player.speed(), options: Player.speeds().map(function (s) { return { label: s === 1 ? t('pl.normal') : s + '×', value: s }; }), onSelect: function (v) { Player.setSpeed(v); } });
  }

  function sleepMenu() {
    var left = sleepAt ? Math.max(0, Math.round((sleepAt - Date.now()) / 60000)) : 0;
    side({ title: t('pl.sleep'), desc: left ? t('pl.sleepLeft', left) : '', value: left ? -1 : 0, options: [0, 15, 30, 45, 60, 90, 120].map(function (m) { return { label: m ? t('time.min', m) : t('o.off'), value: m }; }),
      onSelect: function (m) { sleepAt = m ? Date.now() + m * 60000 : 0; UI.toast(m ? t('pl.sleepSet', m) : t('pl.sleepOff')); } });
  }

  // Canlı yayında kanal listesi paneli
  function channelPanel() {
    var list = opts.list || Lib.get().live; if (!list.length) return;
    var p = document.createElement('div'); p.className = 'chpanel';
    p.innerHTML = '<div class="col-h">' + U.icon('list') + t('pl.chlist') + '</div><div class="list"></div>';
    el.appendChild(p);
    var g = new UI.VGrid(U.$('.list', p), { rowH: 84, gap: 6, render: function (it) {
      var nn = EPG.nowNext(it);
      return '<div class="ch-row' + (it.id === item.id ? ' playing' : '') + '"><span class="num">' + (it.num || '') + '</span><div class="logo">' + UI.poster(it) + '</div><div class="meta"><div class="nm">' + U.esc(it.name) + '</div><div class="ep">' + U.esc(nn && nn.now ? nn.now.t : it.group) + '</div></div></div>';
    }, onEnter: function (it) { closeP(); switchTo(it); } });
    showOSD(false); U.$('.banner', el).classList.remove('show');
    setTimeout(function () { p.classList.add('show'); g.setItems(list); g.idx = Math.max(0, list.indexOf(item)); g.setActive(true); }, 10);
    function closeP() { p.classList.remove('show'); setTimeout(function () { if (p.parentNode) p.parentNode.removeChild(p); }, 250); UI.pop(chPanel.layer); chPanel = null; }
    chPanel = { layer: UI.push({ el: null, onKey: function (k) {
      if (k === 'back' || k === 'right' || k === 'left') { closeP(); return true; }
      return g.onKey(k) || true;
    } }) };
  }

  /* ---------- Kanal değiştirme ---------- */
  function zap(dir) {
    var list = opts.list && opts.list.length ? opts.list : Lib.get().live;
    var i = list.findIndex(function (x) { return x.id === item.id; });
    var n = list[(i + dir + list.length) % list.length];
    if (n) switchTo(n);
  }

  function switchTo(it) {
    saveProgress(true);
    item = it; seekTarget = null;
    Player.play(it, {});
    if (it.type === 'live') { Store.lastChannel(it.id); Store.pushHistory(it, 0, 0); }
    buildOSD(); showOSD(false); banner();
  }

  function digit(d) {
    if (!isLive()) return;
    numBuf += d; var b = U.$('.pl-num', el); b.textContent = numBuf; b.classList.add('show');
    clearTimeout(numT);
    numT = setTimeout(function () {
      var n = +numBuf; numBuf = ''; b.classList.remove('show');
      var it = Lib.byNum(n); if (it) switchTo(it); else UI.toast(t('live.noNum', n));
    }, 1500);
  }

  /* ---------- İleri/geri sarma (biriktirmeli) ---------- */
  function seekBy(dir) {
    if (isLive()) return;
    var d = Player.duration(); if (!d) return;
    var step = S.get('video.seekStep');
    seekTarget = U.clamp((seekTarget != null ? seekTarget : Player.time()) + dir * step, 0, d - 1);
    var s = U.$('.pl-seek', el);
    s.innerHTML = U.icon(dir > 0 ? 'fwd10' : 'back10') + '<b>' + U.fmtTime(seekTarget) + '</b><span>/ ' + U.fmtTime(d) + '</span>';
    s.classList.add('show');
    updateTime();
    clearTimeout(seekT);
    seekT = setTimeout(function () { Player.seek(seekTarget); seekTarget = null; s.classList.remove('show'); }, 750);
  }

  /* ---------- Sonraki bölüm ---------- */
  function playNextEp() {
    var n = Lib.nextEpisode(item); if (!n) return;
    Store.pushHistory(item, Player.duration(), Player.duration());
    var p = Store.getProgress(n.id);
    item = n; Player.play(n, { start: p && p.dur && p.pos < p.dur * 0.95 ? p.pos : 0 });
    buildOSD(); showOSD(true);
  }

  function onEnded() {
    if (isLive()) { Player.play(item, {}); return; }
    var d = Player.duration(); Store.pushHistory(item, d, d);
    var n = item.type === 'series' && S.get('video.autonext') && Lib.nextEpisode(item);
    if (!n) { close(); return; }
    var c = U.$('.next-card', el), sec = 10;
    c.innerHTML = '<div class="nc-art">' + UI.poster(n) + '</div><div class="nc-m"><small>' + t('pl.upNext') + '</small><b>' + U.esc(n.name) + '</b><span class="cd"></span><div class="m-btns"><div class="btn fx primary" data-a="go">' + U.icon('play') + t('pl.playNow') + '</div><div class="btn fx" data-a="no">' + t('ui.cancel') + '</div></div></div>';
    c.classList.add('show');
    var z = new UI.FocusZone(c, { onEnter: function (b) { finish(b.getAttribute('data-a') === 'go'); } });
    z.focus(0, true);
    function finish(go) { clearInterval(nextCard.timer); UI.pop(nextCard.layer); nextCard = null; c.classList.remove('show'); if (go) playNextEp(); else close(); }
    nextCard = { timer: setInterval(function () { sec--; U.$('.cd', c).textContent = t('pl.inSec', sec); if (sec <= 0) finish(true); }, 1000),
      layer: UI.push({ el: null, onKey: function (k) { if (k === 'back') { finish(false); return true; } return z.onKey(k) || true; } }) };
    U.$('.cd', c).textContent = t('pl.inSec', sec);
  }

  /* ---------- Periyodik ---------- */
  function onTick() {
    if (!el) return;
    if (osdVisible()) { updateTime(); if (isLive() && Date.now() % 15000 < 1000) updateEPG(); }
    saveProgress(false);
    if (sleepAt && Date.now() > sleepAt) { sleepAt = 0; UI.toast(t('pl.sleepDone'), 5000); close(); }
  }

  function saveProgress(force) {
    if (!item || isLive() || Player.state() === 'idle') return;
    if (!force && Date.now() - lastSave < 10000) return;
    lastSave = Date.now();
    var d = Player.duration(), c = Player.time();
    if (d > 0 && c > 5) Store.pushHistory(item, c, d);
  }

  /* ---------- Görüntü ve altyazı stili ---------- */
  function applyPicture() {
    if (!el) return;
    U.$('.pl-dim', el).style.opacity = S.get('picture.dim') / 100;
    U.$('.pl-warm', el).style.opacity = S.get('picture.warm') / 100;
  }
  function applySubStyle() {
    if (!el) return;
    U.$('.subtitles', el).className = 'subtitles ' + Screens.settings.subClass() + ' pos-' + S.get('sub.pos');
  }

  /* ---------- Tuşlar ---------- */
  function onKey(k) {
    if (/^\d$/.test(k)) { digit(k); return true; }
    switch (k) {
      case 'play': Player.resume(); flash('play'); return true;
      case 'pause': Player.pause(); flash('pause'); return true;
      case 'playpause': Player.toggle(); flash(Player.state() === 'paused' ? 'pause' : 'play'); return true;
      case 'stop': close(); return true;
      case 'ff': if (isLive()) zap(1); else seekBy(1); return true;
      case 'rw': if (isLive()) zap(-1); else seekBy(-1); return true;
      case 'chup': if (isLive()) zap(1); return true;
      case 'chdown': if (isLive()) zap(-1); return true;
      case 'next': if (isLive()) zap(1); else playNextEp(); return true;
      case 'prev': if (isLive()) zap(-1); return true;
      case 'red': audioMenu(); return true;
      case 'green': case 'caption': subMenu(); return true;
      case 'yellow': qualityMenu(); return true;
      case 'blue': aspectMenu(); return true;
      case 'info': if (isLive() && !osdVisible()) banner(); else { techOn = !techOn; tech(); } return true;
      case 'chlist': case 'guide': if (isLive()) channelPanel(); return true;
    }
    if (osdVisible()) {
      if (k === 'back') { showOSD(false); return true; }
      showOSD(true);
      return zone.onKey(k) || true;
    }
    // OSD gizliyken
    if (k === 'back') {
      if (techOn) { techOn = false; tech(); return true; }
      close(); return true;
    }
    if (k === 'enter') { showOSD(true); return true; }
    if (isLive()) {
      if ((k === 'up' || k === 'down') && S.get('ui.zapKeys')) { zap(k === 'up' ? 1 : -1); return true; }
      if (k === 'left') { channelPanel(); return true; }
      showOSD(true); return true;
    }
    if (k === 'left' || k === 'right') { seekBy(k === 'right' ? 1 : -1); return true; }
    showOSD(true); return true;
  }

  function flash(ic) {
    if (!el) return;
    var f = U.$('.pl-flash', el); f.innerHTML = U.icon(ic); f.classList.remove('show'); void f.offsetWidth; f.classList.add('show');
  }

  /* ---------- Oynatıcı olayları ---------- */
  Player.on('state', updateState);
  Player.on('time', function () { if (osdVisible() && seekTarget == null) updateTime(); });
  Player.on('info', badges);
  Player.on('ended', function () { if (el) onEnded(); });
  Player.on('buffer', function (p) {
    if (!el) return;
    el.classList.toggle('buffering', p < 100);
    U.$('.pl-spin span', el).textContent = p > 0 && p < 100 ? p + '%' : '';
  });
  Player.on('retry', function (n) { if (el) UI.toast(t('pl.retry', n)); });
  Player.on('error', function (msg) {
    if (!el) return;
    var e = U.$('.pl-err', el);
    e.innerHTML = U.icon('info') + '<b>' + t('pl.cantPlay') + '</b><span>' + U.esc(msg) + '</span><small>' + (isLive() ? t('pl.errLiveHint') : t('pl.errHint')) + '</small>';
    e.classList.add('show'); showOSD(true);
  });
  Player.on('subtitle', function (text, dur) {
    if (!el) return;
    var s = U.$('.subtitles span', el);
    s.innerHTML = U.esc(text || '').replace(/&lt;br\s*\/?&gt;|\n/gi, '<br>').replace(/&lt;(\/?)(i|b|u)&gt;/gi, '<$1$2>');
    clearTimeout(subT);
    if (text && dur) subT = setTimeout(function () { s.innerHTML = ''; }, dur);
  });
  S.onChange(function (k) { if (/^picture\./.test(k)) applyPicture(); if (/^sub\./.test(k)) applySubStyle(); });
  Lib.onUpdate(function (e) { if (e.type === 'epg') updateEPG(); });

  return { open: open, close: close, isOpen: isOpen };
})();
