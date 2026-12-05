/* Nova TV - uzaktan liste dosyası (listeler.txt) eşitleme
 * Satır biçimi:   Ad | adres | tür        (tür isteğe bağlı: canli, film, dizi, otomatik)
 *            ya da yalnızca adres.  # ile başlayan satırlar yorumdur.
 * Adres bir M3U adresi, GitHub dosya adresi veya "kullanici/depo" olabilir. */
var Remote = (function () {
  var KINDS = { canli: 'live', 'canlı': 'live', live: 'live', tv: 'live', film: 'movie', movie: 'movie', filmler: 'movie',
    dizi: 'series', series: 'series', diziler: 'series', otomatik: 'auto', auto: 'auto' };

  function url() { return S.get('adv.remoteList') || ''; }

  // raw.githubusercontent adresinden düzenleme sayfası adresini üret
  function editUrl() {
    var m = /^https:\/\/raw\.githubusercontent\.com\/([^\/]+)\/([^\/]+)\/([^\/]+)\/(.+)$/.exec(url());
    return m ? 'github.com/' + m[1] + '/' + m[2] + '/edit/' + m[3] + '/' + m[4] : url();
  }

  function parse(txt) {
    var out = [];
    String(txt || '').split(/\r?\n/).forEach(function (ln) {
      ln = ln.trim();
      if (!ln || ln.charAt(0) === '#') return;
      var p = ln.split('|').map(function (x) { return x.trim(); });
      var name = '', u = '', kind = 'auto';
      if (p.length === 1) u = p[0];
      else { name = p[0]; u = p[1]; kind = KINDS[U.norm(p[2] || '')] || KINDS[(p[2] || '').toLowerCase()] || 'auto'; }
      if (!u) return;
      out.push({ name: name, url: u, kind: kind });
    });
    return out;
  }

  function nameFrom(u) {
    try { var f = decodeURIComponent(u.split('?')[0].split('/').pop()); return f.replace(/\.(m3u8?|txt)$/i, '') || u; } catch (e) { return u; }
  }

  // Bir satırı uygulama kaynağına çevir (GitHub depoları taranır)
  function toSource(e) {
    var gp = GH.parse(e.url);
    if (gp && !gp.file && gp.owner && !/\.(m3u8?)(\?|$)/i.test(e.url)) {
      return GH.scan(gp).then(function (res) {
        if (!res.files.length) return null;
        return { type: 'github', key: e.url, name: e.name || gp.owner + '/' + gp.repo, kind: e.kind,
          gh: { owner: gp.owner, repo: gp.repo, branch: res.branch, paths: res.files.map(function (f) { return f.path; }) } };
      }, function () { return null; });
    }
    var u = gp && gp.file ? gp.file : GH.normalizeUrl(e.url);
    return Promise.resolve({ type: 'url', key: e.url, url: u, name: e.name || nameFrom(u), kind: e.kind });
  }

  // Eşitle: yeni satırları ekle, silinen satırları kaldır, ad/tür değişikliklerini uygula
  function sync(timeout) {
    var src = url();
    if (!src) return Promise.resolve({ changed: false });
    var sep = src.indexOf('?') < 0 ? '?' : '&';
    var job = U.fetchText(src + sep + 't=' + Date.now(), { timeout: timeout || 8000 }).then(function (txt) {
      var entries = parse(txt);
      return Promise.all(entries.map(toSource)).then(function (list) {
        list = list.filter(Boolean);
        var changed = false, keys = {};
        list.forEach(function (s) {
          keys[s.key] = 1;
          var cur = Store.sources().filter(function (x) { return x.remoteKey === s.key; })[0];
          if (!cur) {
            Store.addSource({ type: s.type, url: s.url, gh: s.gh, name: s.name, kind: s.kind, remote: true, remoteKey: s.key });
            changed = true;
          } else if (cur.name !== s.name || cur.kind !== s.kind) {
            Store.updateSource(cur.id, { name: s.name, kind: s.kind });
            changed = true;
          }
        });
        Store.sources().filter(function (x) { return x.remote && !keys[x.remoteKey]; }).forEach(function (x) {
          Store.removeSource(x.id); changed = true;
        });
        S.ls('remoteSync', { ts: Date.now(), count: list.length, error: '' });
        return { changed: changed, count: list.length };
      });
    }).catch(function (e) {
      // Dosya henüz yoksa (404) sessizce geç
      S.ls('remoteSync', { ts: Date.now(), count: 0, error: e.message });
      return { changed: false, error: e.message };
    });
    // Açılışı geciktirmesin
    return Promise.race([job, new Promise(function (r) { setTimeout(function () { r({ changed: false, slow: true }); }, (timeout || 8000) + 500); })]);
  }

  function status() { return S.ls('remoteSync') || {}; }

  return { sync: sync, parse: parse, editUrl: editUrl, url: url, status: status };
})();
