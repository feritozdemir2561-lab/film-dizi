/* Nova TV - M3U / M3U8 ayrıştırıcı ve içerik sınıflandırıcı */
var M3U = (function () {
  var RE_ATTR = /([\w\-]+)\s*=\s*"([^"]*)"/g;
  var RE_SE = /^(.*?)[\s._\-|:]*(?:\bS(?:ezon)?\s?(\d{1,2})\s?[._\-]?\s?E(?:p|B|ps)?\s?(\d{1,4})\b|\b(\d{1,2})x(\d{1,3})\b|\b(\d{1,2})\.?\s*Sezon\s*(\d{1,4})\.?\s*B[öo]l[üu]m|\bSeason\s*(\d{1,2})\s*Episode\s*(\d{1,4}))/i;
  var RE_EP_ONLY = /^(.*?)[\s._\-|:]+(\d{1,4})\.?\s*B[öo]l[üu]m\b/i;
  var RE_MOVIE_GROUP = /(film|movie|sinema|cinema|vod|box ?office|yerli film|yabanc[ıi] film|4k film|imdb)/i;
  var RE_SERIES_GROUP = /(dizi|series|show|sezon|season|tv shows|netflix dizi|anime)/i;
  var RE_LIVE_GROUP = /(canl[ıi]|live|ulusal|haber|news|spor|sport|belgesel|m[üu]zik|music|kids|[çc]ocuk|radyo|radio|tv)/i;
  var RE_VOD_EXT = /\.(mp4|mkv|avi|mov|wmv|m4v|webm|flv|ts\?.*vod)(\?|$)/i;
  var RE_ADULT = /(xxx|adult|\+18|18\+|yeti[şs]kin|porn|erotic|for adults)/i;

  function parseInf(line) {
    // "#EXTINF:-1 tvg-id="x" group-title="y",Kanal Adı"
    var body = line.slice(8), inQ = false, comma = -1;
    for (var i = 0; i < body.length; i++) {
      var c = body.charAt(i);
      if (c === '"') inQ = !inQ;
      else if (c === ',' && !inQ) { comma = i; break; }
    }
    var head = comma >= 0 ? body.slice(0, comma) : body;
    var name = comma >= 0 ? body.slice(comma + 1).trim() : '';
    var attrs = {}, m;
    RE_ATTR.lastIndex = 0;
    while ((m = RE_ATTR.exec(head))) attrs[m[1].toLowerCase()] = m[2];
    return { name: name, attrs: attrs };
  }

  function classify(it, forced) {
    if (forced && forced !== 'auto') return forced;
    var u = it.url.toLowerCase(), g = it.group || '';
    if (/\/series\//.test(u)) return 'series';
    if (/\/movie\//.test(u)) return 'movie';
    if (/\/live\//.test(u)) return 'live';
    var se = RE_SE.test(it.name) || RE_EP_ONLY.test(it.name);
    if (RE_SERIES_GROUP.test(g) && se) return 'series';
    if (se && (RE_VOD_EXT.test(u) || RE_SERIES_GROUP.test(g) || RE_MOVIE_GROUP.test(g))) return 'series';
    if (RE_SERIES_GROUP.test(g) && !RE_LIVE_GROUP.test(g)) return 'series';
    if (RE_MOVIE_GROUP.test(g)) return 'movie';
    if (RE_VOD_EXT.test(u)) return se ? 'series' : 'movie';
    return 'live';
  }

  function parseSE(name) {
    var m = RE_SE.exec(name);
    if (m) {
      var s = m[2] || m[4] || m[6] || m[8], e = m[3] || m[5] || m[7] || m[9];
      return { show: cleanShow(m[1]) || name, s: +s, e: +e };
    }
    m = RE_EP_ONLY.exec(name);
    if (m) return { show: cleanShow(m[1]), s: 1, e: +m[2] };
    return null;
  }

  function cleanShow(s) {
    return String(s || '').replace(/[\s._\-|:]+$/, '').replace(/\s*\((19|20)\d\d\)\s*$/, '').replace(/[._]/g, ' ').trim();
  }

  function parse(text, src) {
    text = String(text || '').replace(/^﻿/, '');
    var lines = text.split(/\r?\n/);
    var items = [], epg = '', cur = null, opts = {}, grp = '';
    var kind = (src && src.kind) || 'auto', sid = (src && src.id) || 'x';
    var head = lines[0] || '';
    var hm = /(?:x-tvg-url|url-tvg|tvg-url)\s*=\s*"([^"]+)"/i.exec(head);
    if (hm) epg = hm[1].split(',')[0].trim();

    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i].trim();
      if (!ln) continue;
      if (ln.charAt(0) === '#') {
        var up = ln.slice(0, 12).toUpperCase();
        if (up.indexOf('#EXTINF') === 0) { cur = parseInf(ln); grp = ''; }
        else if (up.indexOf('#EXTGRP') === 0) grp = ln.slice(8).trim();
        else if (up.indexOf('#EXTVLCOPT') === 0) {
          var o = ln.slice(11); var p = o.indexOf('=');
          if (p > 0) opts[o.slice(0, p).trim().toLowerCase()] = o.slice(p + 1).trim();
        } else if (up.indexOf('#EXTM3U') === 0 && !epg) {
          var em = /(?:x-tvg-url|url-tvg)\s*=\s*"([^"]+)"/i.exec(ln); if (em) epg = em[1].split(',')[0].trim();
        }
        continue;
      }
      // URL satırı
      if (!/^(https?|rtmp|rtsp|udp|rtp|mms|file):/i.test(ln) && ln.indexOf('//') !== 0) { cur = null; opts = {}; continue; }
      var a = cur ? cur.attrs : {};
      var name = (cur && cur.name) || a['tvg-name'] || ln.split('/').pop().split('?')[0];
      var url = ln, ua = opts['http-user-agent'] || a['user-agent'] || '', ref = opts['http-referrer'] || opts['http-referer'] || a['referrer'] || '';
      // "url|User-Agent=..." biçimi
      var pipe = url.indexOf('|');
      if (pipe > 0) {
        var extra = url.slice(pipe + 1); url = url.slice(0, pipe);
        extra.split('&').forEach(function (kv) {
          var q = kv.split('='); var k = (q[0] || '').toLowerCase(); var v = decodeURIComponent(q.slice(1).join('=') || '');
          if (k === 'user-agent') ua = v; else if (k === 'referer' || k === 'referrer') ref = v;
        });
      }
      var it = {
        name: name.trim(),
        url: url,
        logo: a['tvg-logo'] || a['logo'] || '',
        group: (a['group-title'] || grp || '').trim() || t('lib.ungrouped'),
        tvgId: a['tvg-id'] || '',
        tvgName: a['tvg-name'] || '',
        num: a['tvg-chno'] ? +a['tvg-chno'] : 0,
        ua: ua, ref: ref,
        src: sid
      };
      it.id = U.hash(sid + '|' + it.url + '|' + it.name);
      it.type = classify(it, kind);
      it.adult = RE_ADULT.test(it.group) || RE_ADULT.test(it.name);
      if (it.type === 'series') it.se = parseSE(it.name) || { show: cleanShow(it.group) || it.name, s: 1, e: 0 };
      items.push(it);
      cur = null; opts = {};
    }
    return { items: items, epg: epg };
  }

  function looksLikeM3U(text) { return /#EXTM3U|#EXTINF/i.test(String(text).slice(0, 4000)); }

  return { parse: parse, parseSE: parseSE, looksLikeM3U: looksLikeM3U, RE_ADULT: RE_ADULT };
})();
