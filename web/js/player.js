/* Nova TV - oynatıcı motoru
 * AVPlay:   Samsung Tizen yerel oynatıcısı (HLS, DASH, MP4, MKV, TS; 4K/HDR, çoklu ses ve altyazı)
 * Android:  ExoPlayer (Media3) — Android uygulamasındaki NovaAndroid köprüsü üzerinden
 * HTML5:    tarayıcı/test ortamı veya isteğe bağlı yedek motor */
var Player = (function () {
  var av = (window.webapis && webapis.avplay) ? webapis.avplay : null;
  var an = window.NovaAndroid || null;
  var vid = document.getElementById('h5');
  var ev = {};
  var st = { item: null, url: '', state: 'idle', rect: null, session: 0, variants: [], quality: 'auto', retries: 0,
    aspect: null, speed: 1, curTime: 0, dur: 0, subIdx: -1, audIdx: -1, engine: 'html5' };

  function on(n, fn) { (ev[n] = ev[n] || []).push(fn); }
  function emit(n, a, b) { (ev[n] || []).forEach(function (fn) { try { fn(a, b); } catch (e) { console.error(e); } }); }
  function setState(s) { st.state = s; emit('state', s); }

  function engine() {
    if (S.get('video.engine') === 'html5') return 'html5';
    return av ? 'avplay' : an ? 'android' : 'html5';
  }
  function hasAV() { return !!(av || an); }

  var devInfo = null;
  function device() {
    if (!devInfo) { try { devInfo = an ? JSON.parse(an.deviceInfo()) : {}; } catch (e) { devInfo = {}; } }
    return devInfo;
  }
  function uhdSupported() {
    if (an) return !!device().uhd;
    try { return webapis.productinfo.isUdPanelSupported(); } catch (e) { return false; }
  }

  /* ---------- HLS ana listesinden kalite seçenekleri ---------- */
  function loadVariants(url) {
    if (!/\.m3u8(\?|$)|\/hls\/|m3u8/i.test(url)) return Promise.resolve([]);
    return U.fetchText(url, { timeout: 6000 }).then(function (txt) {
      if (txt.indexOf('#EXT-X-STREAM-INF') < 0) return [];
      var lines = txt.split(/\r?\n/), out = [];
      for (var i = 0; i < lines.length; i++) {
        if (lines[i].indexOf('#EXT-X-STREAM-INF') !== 0) continue;
        var bw = +((/BANDWIDTH=(\d+)/.exec(lines[i]) || [])[1] || 0);
        var res = (/RESOLUTION=(\d+)x(\d+)/.exec(lines[i]) || []);
        var j = i + 1; while (j < lines.length && (!lines[j].trim() || lines[j].charAt(0) === '#')) j++;
        if (!lines[j]) continue;
        var u = lines[j].trim();
        try { u = new URL(u, url).href; } catch (e) {}
        var h = +(res[2] || 0);
        out.push({ h: h, w: +(res[1] || 0), bw: bw, url: u, label: h ? (h >= 2000 ? '4K ' : '') + h + 'p' : Math.round(bw / 1000) + ' kbps' });
      }
      out.sort(function (a, b) { return (b.h - a.h) || (b.bw - a.bw); });
      // Aynı çözünürlüğün en yüksek bit hızlı olanını tut
      var seen = {}; return out.filter(function (v) { var k = v.h || v.bw; if (seen[k]) return false; seen[k] = 1; return true; });
    }).catch(function () { return []; });
  }

  function pickVariant(q) {
    if (q === 'auto' || !st.variants.length) return null;
    var cap = +q, best = null;
    st.variants.forEach(function (v) { if (v.h && v.h <= cap && (!best || v.h > best.h)) best = v; });
    return best || st.variants[st.variants.length - 1];
  }

  /* ---------- Ortak oynatma ---------- */
  function play(item, opts) {
    opts = opts || {};
    stopInternal();
    var sess = ++st.session;
    st.item = item; st.rect = opts.rect || null; st.retries = opts.retries || 0;
    st.curTime = 0; st.dur = 0; st.speed = 1; st.subIdx = -1; st.audIdx = -1;
    st.quality = opts.quality || S.get('video.quality');
    st.engine = engine();
    setState('loading');
    emit('open', item);
    var startAt = opts.start || 0;
    var vp = opts.keepVariants ? Promise.resolve(st.variants) : loadVariants(item.url);
    vp.then(function (vars) {
      if (sess !== st.session) return;
      st.variants = vars;
      var v = pickVariant(st.quality);
      st.url = v ? v.url : item.url;
      if (st.engine === 'avplay') avOpen(sess, startAt);
      else if (st.engine === 'android') anOpen(sess, startAt);
      else h5Open(sess, startAt);
    });
  }

  function onFail(sess, msg) {
    if (sess !== st.session) return;
    var max = S.get('video.retry');
    if (st.item && st.item.type === 'live' && st.retries < max) {
      st.retries++;
      emit('retry', st.retries);
      var it = st.item, n = st.retries;
      setTimeout(function () { if (sess === st.session) play(it, { rect: st.rect, retries: n, keepVariants: true }); }, 1500);
      return;
    }
    setState('error');
    emit('error', msg || t('player.error'));
  }

  /* ---------- AVPlay ---------- */
  function avOpen(sess, startAt) {
    try {
      av.open(st.url);
      av.setListener({
        onbufferingstart: function () { if (sess === st.session) emit('buffer', 0); },
        onbufferingprogress: function (p) { if (sess === st.session) emit('buffer', p); },
        onbufferingcomplete: function () { if (sess === st.session) emit('buffer', 100); },
        oncurrentplaytime: function (ms) { if (sess === st.session) { st.curTime = ms / 1000; emit('time', st.curTime); } },
        onstreamcompleted: function () { if (sess === st.session) { setState('ended'); emit('ended'); } },
        onerror: function (type) { onFail(sess, t('player.error') + ' (' + type + ')'); },
        onevent: function (type, data) { },
        onsubtitlechange: function (duration, text) { if (sess === st.session) emit('subtitle', text, duration); },
        ondrmevent: function () { }
      });
      applyRect();
      var ua = st.item.ua || S.get('adv.ua');
      if (ua) { try { av.setStreamingProperty('USER_AGENT', ua); } catch (e) {} }
      var uhd = S.get('video.uhd');
      if (uhd === 'on' || (uhd === 'auto' && uhdSupported())) { try { av.setStreamingProperty('SET_MODE_4K', 'TRUE'); } catch (e) {} }
      if (st.quality === 'auto' && !st.variants.length) {
        try { av.setStreamingProperty('ADAPTIVE_INFO', 'STARTBITRATE=HIGHEST|SKIPBITRATE=LOWEST'); } catch (e) {}
      }
      var buf = S.get('video.buffer');
      try {
        av.setBufferingParam('PLAYER_BUFFER_FOR_PLAY', 'PLAYER_BUFFER_SIZE_IN_SECOND', buf);
        av.setBufferingParam('PLAYER_BUFFER_FOR_RESUME', 'PLAYER_BUFFER_SIZE_IN_SECOND', Math.max(buf, 5));
      } catch (e) {}
      av.prepareAsync(function () {
        if (sess !== st.session) return;
        try { st.dur = (av.getDuration() || 0) / 1000; } catch (e) {}
        var go = function () {
          if (sess !== st.session) return;
          av.play(); setState('playing'); st.retries = 0;
          setTimeout(function () { if (sess === st.session) { applyPrefs(); emit('info'); } }, 600);
        };
        if (startAt > 0 && st.dur > 0) av.seekTo(Math.floor(startAt * 1000), go, go); else go();
      }, function (e) { onFail(sess, t('player.error') + ' (' + (e && e.name || e) + ')'); });
    } catch (e) {
      onFail(sess, t('player.error') + ': ' + (e.message || e.name || e));
    }
  }

  /* ---------- Android / ExoPlayer ---------- */
  function anOpen(sess, startAt) {
    try {
      an.open(JSON.stringify({
        sess: sess, url: st.url, ua: st.item.ua || S.get('adv.ua') || '', ref: st.item.ref || '',
        start: Math.floor((startAt || 0) * 1000), buffer: S.get('video.buffer'),
        hls: /\.m3u8(\?|$)|\/hls\/|m3u8/i.test(st.url), live: st.item.type === 'live'
      }));
      applyRect();
    } catch (e) { onFail(sess, t('player.error') + ': ' + (e.message || e)); }
  }

  // Android tarafı olayları bu fonksiyona gönderir
  window.NovaNativeEvent = function (sess, type, a, b) {
    if (sess !== st.session) return;
    switch (type) {
      case 'ready':
        st.dur = (a || 0) / 1000;
        if (st.state === 'loading') { setState('playing'); st.retries = 0; setTimeout(function () { if (sess === st.session) { applyPrefs(); emit('info'); } }, 400); }
        break;
      case 'buffer': emit('buffer', a); break;
      case 'time': st.curTime = a / 1000; if (b > 0) st.dur = b / 1000; emit('time', st.curTime); break;
      case 'playing': if (st.state === 'playing' || st.state === 'paused') setState(a ? 'playing' : 'paused'); break;
      case 'ended': setState('ended'); emit('ended'); break;
      case 'error': onFail(sess, t('player.error') + ' (' + a + ')'); break;
      case 'subtitle': emit('subtitle', a || '', 0); break;
      case 'tracks': emit('info'); break;
    }
  };

  var AV_ASPECT = {
    letter: 'PLAYER_DISPLAY_MODE_LETTER_BOX', full: 'PLAYER_DISPLAY_MODE_FULL_SCREEN',
    crop: 'PLAYER_DISPLAY_MODE_CROPPED_FULL', origin: 'PLAYER_DISPLAY_MODE_ORIGIN_SIZE',
    auto: 'PLAYER_DISPLAY_MODE_AUTO_ASPECT_RATIO'
  };
  var H5_FIT = { letter: 'contain', full: 'fill', crop: 'cover', origin: 'none', auto: 'contain' };

  function currentAspect() { return st.aspect || S.get('video.aspect'); }

  function applyRect() {
    var r = st.rect || { x: 0, y: 0, w: 1920, h: 1080 };
    var asp = st.rect ? 'letter' : currentAspect();
    if (st.engine === 'avplay') {
      try { av.setDisplayRect(Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h)); } catch (e) {}
      try { av.setDisplayMethod(AV_ASPECT[asp] || AV_ASPECT.letter); } catch (e) { try { av.setDisplayMethod(AV_ASPECT.letter); } catch (x) {} }
    } else if (st.engine === 'android') {
      try { an.setRect(Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h), asp); } catch (e) {}
    } else {
      var k = window.innerWidth / 1920;
      vid.style.left = r.x * k + 'px'; vid.style.top = r.y * k + 'px';
      vid.style.width = r.w * k + 'px'; vid.style.height = r.h * k + 'px';
      vid.style.objectFit = H5_FIT[asp] || 'contain';
      applyFilters();
    }
  }

  function applyFilters() {
    if (st.engine !== 'html5') return;
    vid.style.filter = 'brightness(' + S.get('picture.brightness') / 100 + ') contrast(' + S.get('picture.contrast') / 100 + ') saturate(' + S.get('picture.saturation') / 100 + ')';
  }

  /* ---------- HTML5 ---------- */
  var h5sess = 0;
  function h5Open(sess, startAt) {
    h5sess = sess;
    vid.style.display = 'block';
    applyRect();
    vid.src = st.url;
    vid.playbackRate = 1;
    var started = false;
    vid.onloadedmetadata = function () {
      if (sess !== h5sess) return;
      st.dur = isFinite(vid.duration) ? vid.duration : 0;
      if (startAt > 0 && st.dur) vid.currentTime = startAt;
    };
    vid.onplaying = function () { if (sess !== h5sess) return; setState('playing'); emit('buffer', 100); if (!started) { started = true; st.retries = 0; applyPrefs(); emit('info'); } };
    vid.onwaiting = function () { if (sess === h5sess) emit('buffer', 0); };
    vid.ontimeupdate = function () { if (sess === h5sess) { st.curTime = vid.currentTime; emit('time', st.curTime); } };
    vid.onended = function () { if (sess === h5sess) { setState('ended'); emit('ended'); } };
    vid.onerror = function () { if (sess === h5sess) onFail(sess, t('player.error') + ' (HTML5 ' + (vid.error ? vid.error.code : '') + ')'); };
    var p = vid.play(); if (p && p.catch) p.catch(function () {});
  }

  /* ---------- Kontroller ---------- */
  function stopInternal() {
    st.session++;
    try { if (av) { av.stop(); av.close(); } } catch (e) {}
    try { if (an) an.stop(); } catch (e) {}
    try { vid.onerror = null; vid.pause(); vid.removeAttribute('src'); vid.load(); vid.style.display = 'none'; } catch (e) {}
  }
  function stop() { stopInternal(); st.item = null; st.variants = []; setState('idle'); emit('stop'); }

  function pause() {
    if (st.state !== 'playing') return;
    try { if (st.engine === 'avplay') av.pause(); else if (st.engine === 'android') an.pause(); else vid.pause(); } catch (e) {}
    setState('paused');
  }
  function resume() {
    if (st.state !== 'paused') return;
    try { if (st.engine === 'avplay') av.play(); else if (st.engine === 'android') an.play(); else vid.play(); } catch (e) {}
    setState('playing');
  }
  function toggle() { if (st.state === 'playing') pause(); else if (st.state === 'paused') resume(); }

  function seek(sec) {
    sec = Math.max(0, st.dur ? Math.min(sec, st.dur - 2) : sec);
    st.curTime = sec; emit('time', sec);
    try {
      if (st.engine === 'avplay') av.seekTo(Math.floor(sec * 1000), function () {}, function () {});
      else if (st.engine === 'android') an.seek(Math.floor(sec * 1000));
      else vid.currentTime = sec;
    } catch (e) {}
  }

  function time() {
    try { if (st.engine === 'avplay' && st.state !== 'idle') return av.getCurrentTime() / 1000; } catch (e) {}
    return st.engine === 'html5' ? vid.currentTime || 0 : st.curTime;
  }
  function duration() {
    if (st.engine === 'android') return st.dur || 0;
    if (st.engine === 'html5') return isFinite(vid.duration) ? vid.duration : 0;
    if (!st.dur) try { st.dur = av.getDuration() / 1000; } catch (e) {}
    return st.dur || 0;
  }

  function setRect(rect) { st.rect = rect || null; if (st.state !== 'idle') applyRect(); }
  function setAspect(a) { st.aspect = a; applyRect(); }

  function speeds() { return st.engine === 'avplay' ? [1, 2, 4] : [0.5, 0.75, 1, 1.25, 1.5, 2]; }
  function setSpeed(x) {
    st.speed = x;
    try { if (st.engine === 'avplay') av.setSpeed(x); else if (st.engine === 'android') an.setSpeed(x); else vid.playbackRate = x; } catch (e) {}
  }

  /* ---------- Ses / altyazı izleri ---------- */
  function parseExtra(s) {
    if (!s) return {};
    try { return JSON.parse(s); } catch (e) {
      var o = {}; String(s).replace(/"?(\w+)"?\s*:\s*"?([^",}]*)"?/g, function (m, k, v) { o[k] = v; }); return o;
    }
  }

  function tracks() {
    var out = { audio: [], text: [], video: null };
    if (st.engine === 'avplay') {
      try {
        var all = av.getTotalTrackInfo() || [];
        for (var i = 0; i < all.length; i++) {
          var tr = all[i], x = parseExtra(tr.extra_info);
          if (tr.type === 'AUDIO') out.audio.push({ idx: tr.index, lang: x.language || x.lang || '', ch: x.channels, codec: x.fourCC || '' });
          else if (tr.type === 'TEXT') out.text.push({ idx: tr.index, lang: x.track_lang || x.language || '', codec: x.subtitle_type || '' });
          else if (tr.type === 'VIDEO' && !out.video) out.video = { w: +x.Width || 0, h: +x.Height || 0, codec: x.fourCC || '', bitrate: +x.Bit_rate || 0, fps: x.framerate || '' };
        }
        try {
          var cur = av.getCurrentStreamInfo() || [];
          cur.forEach(function (c) {
            var cx = parseExtra(c.extra_info);
            if (c.type === 'AUDIO' && st.audIdx < 0) st.audIdx = c.index;
            if (c.type === 'VIDEO' && cx.Width) out.video = { w: +cx.Width, h: +cx.Height, codec: cx.fourCC || '', bitrate: +cx.Bit_rate || 0 };
          });
        } catch (e) {}
      } catch (e) {}
    } else if (st.engine === 'android') {
      try {
        var j = JSON.parse(an.tracks() || '{}');
        out.audio = j.audio || []; out.text = j.text || []; out.video = j.video || null;
        out.audio.forEach(function (x) { if (x.sel) st.audIdx = x.idx; });
        var selT = out.text.filter(function (x) { return x.sel; })[0];
        if (selT) st.subIdx = selT.idx;
      } catch (e) {}
    } else {
      var at = vid.audioTracks;
      if (at) for (var a = 0; a < at.length; a++) { out.audio.push({ idx: a, lang: at[a].language || at[a].label || '' }); if (at[a].enabled) st.audIdx = a; }
      var tt = vid.textTracks;
      if (tt) for (var b = 0; b < tt.length; b++) out.text.push({ idx: b, lang: tt[b].language || tt[b].label || '' });
      if (vid.videoWidth) out.video = { w: vid.videoWidth, h: vid.videoHeight, codec: '' };
    }
    if (out.audio.length && st.audIdx < 0) st.audIdx = out.audio[0].idx;
    return out;
  }

  function setAudio(idx) {
    st.audIdx = idx;
    try {
      if (st.engine === 'avplay') av.setSelectTrack('AUDIO', idx);
      else if (st.engine === 'android') an.selectAudio(idx);
      else if (vid.audioTracks) for (var i = 0; i < vid.audioTracks.length; i++) vid.audioTracks[i].enabled = (i === idx);
    } catch (e) { console.warn(e); }
  }

  function setSubtitle(idx) {
    st.subIdx = idx;
    emit('subtitle', '', 0);
    try {
      if (st.engine === 'avplay') {
        if (idx < 0) av.setSilentSubtitle(true);
        else { av.setSelectTrack('TEXT', idx); av.setSilentSubtitle(false); }
      } else if (st.engine === 'android') {
        an.selectText(idx);
      } else if (vid.textTracks) {
        for (var i = 0; i < vid.textTracks.length; i++) vid.textTracks[i].mode = (i === idx ? 'showing' : 'disabled');
      }
    } catch (e) { console.warn(e); }
  }

  function langMatch(l, pref) {
    l = String(l || '').toLowerCase(); if (!l) return false;
    var alias = { tur: ['tr', 'tur', 'turkish', 'türkçe'], eng: ['en', 'eng', 'english'], deu: ['de', 'ger', 'deu', 'german'],
      fra: ['fr', 'fre', 'fra', 'french'], ara: ['ar', 'ara', 'arabic'], rus: ['ru', 'rus'], spa: ['es', 'spa'], ita: ['it', 'ita'] };
    return (alias[pref] || [pref]).some(function (a) { return l === a || l.indexOf(a) === 0; });
  }

  // Tercih edilen ses/altyazı dilini otomatik uygula
  function applyPrefs() {
    var tr = tracks();
    var al = S.get('audio.lang');
    if (al !== 'auto') { var a = tr.audio.filter(function (x) { return langMatch(x.lang, al); })[0]; if (a && a.idx !== st.audIdx) setAudio(a.idx); }
    if (!tr.text.length) return;
    if (!S.get('sub.enabled')) { setSubtitle(-1); return; }
    var sl = S.get('sub.lang');
    var s = sl === 'auto' ? null : tr.text.filter(function (x) { return langMatch(x.lang, sl); })[0];
    if (s) setSubtitle(s.idx); else if (sl !== 'auto') setSubtitle(-1);
  }

  function setQuality(q) {
    if (!st.item) return;
    var pos = st.item.type === 'live' ? 0 : time();
    play(st.item, { rect: st.rect, start: pos, quality: q, keepVariants: true });
  }

  /* ---------- TV ses kontrolü ---------- */
  var Vol = {
    ok: function () { return !!(an || (window.tizen && tizen.tvaudiocontrol)); },
    get: function () { if (an) return an.getVolume(); try { return tizen.tvaudiocontrol.getVolume(); } catch (e) { return Math.round(vid.volume * 100); } },
    set: function (v) { v = U.clamp(v, 0, 100); if (an) { an.setVolume(v); return v; } try { tizen.tvaudiocontrol.setVolume(v); } catch (e) { vid.volume = v / 100; } return v; },
    muted: function () { if (an) return an.isMuted(); try { return tizen.tvaudiocontrol.isMute(); } catch (e) { return vid.muted; } },
    mute: function (m) { if (an) { an.setMute(!!m); return; } try { tizen.tvaudiocontrol.setMute(m); } catch (e) { vid.muted = m; } }
  };

  // Uygulama arka plana alınınca oynatmayı askıya al
  document.addEventListener('visibilitychange', function () {
    if (!av || st.engine !== 'avplay' || st.state === 'idle') return;
    try { if (document.hidden) av.suspend(); else av.restore(); } catch (e) {}
  });

  S.onChange(function (k) { if (/^picture\./.test(k)) applyFilters(); });

  return {
    on: on, play: play, stop: stop, pause: pause, resume: resume, toggle: toggle, seek: seek,
    time: time, duration: duration, setRect: setRect, setAspect: setAspect, currentAspect: currentAspect,
    speeds: speeds, setSpeed: setSpeed, tracks: tracks, setAudio: setAudio, setSubtitle: setSubtitle,
    setQuality: setQuality, engine: engine, hasAV: hasAV, uhdSupported: uhdSupported, Vol: Vol, device: device,
    state: function () { return st.state; }, item: function () { return st.item; },
    variants: function () { return st.variants; }, quality: function () { return st.quality; },
    speed: function () { return st.speed; }, subIdx: function () { return st.subIdx; }, audIdx: function () { return st.audIdx; },
    rect: function () { return st.rect; }
  };
})();
