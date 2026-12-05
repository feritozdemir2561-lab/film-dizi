/* Nova TV - GitHub depolarından M3U listesi bulma */
var GH = (function () {
  var API = 'https://api.github.com';
  var RAW = 'https://raw.githubusercontent.com';
  var RE_PL = /\.(m3u8?|m3u_plus)$/i;

  function headers() {
    var h = { 'Accept': 'application/vnd.github+json' };
    var tk = S.get('adv.ghToken');
    if (tk) h['Authorization'] = 'token ' + tk;
    return h;
  }

  function api(path) {
    return U.fetchText(API + path, { headers: headers(), timeout: 30000 }).then(JSON.parse, function (e) {
      if (/403/.test(e.message)) throw new Error(t('gh.ratelimit'));
      if (/404/.test(e.message)) throw new Error(t('gh.notfound'));
      throw e;
    });
  }

  // Kullanıcı girdisini çöz: "kullanici/depo", tam GitHub adresi, blob/raw dosya adresi
  function parse(input) {
    var s = String(input || '').trim().replace(/\.git$/, '').replace(/\/+$/, '');
    if (!s) return null;
    var m;
    if ((m = /^https?:\/\/raw\.githubusercontent\.com\//i.exec(s))) return { file: s };
    if ((m = /^https?:\/\/gist\.githubusercontent\.com\//i.exec(s))) return { file: s };
    if ((m = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^\/]+)\/([^\/]+)\/(?:blob|raw)\/([^\/]+)\/(.+)$/i.exec(s)))
      return { file: RAW + '/' + m[1] + '/' + m[2] + '/' + m[3] + '/' + m[4] };
    if ((m = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^\/]+)\/([^\/]+)\/tree\/([^\/]+)(?:\/(.+))?$/i.exec(s)))
      return { owner: m[1], repo: m[2], branch: m[3], path: m[4] || '' };
    if ((m = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^\/]+)\/([^\/]+)$/i.exec(s)))
      return { owner: m[1], repo: m[2] };
    if ((m = /^https?:\/\/([^.]+)\.github\.io\/([^\/]+)\/?(.*)$/i.exec(s)))
      return RE_PL.test(s) ? { file: s } : { owner: m[1], repo: m[2], pages: true };
    if ((m = /^([\w.\-]+)\/([\w.\-]+)$/.exec(s))) return { owner: m[1], repo: m[2] };
    return null;
  }

  function rawUrl(o, r, b, p) {
    return RAW + '/' + o + '/' + r + '/' + b + '/' + p.split('/').map(encodeURIComponent).join('/');
  }

  // Depodaki tüm M3U dosyalarını listele
  function scan(info) {
    var branchP = info.branch ? Promise.resolve(info.branch) : api('/repos/' + info.owner + '/' + info.repo).then(function (r) { return r.default_branch || 'main'; });
    return branchP.then(function (branch) {
      return api('/repos/' + info.owner + '/' + info.repo + '/git/trees/' + encodeURIComponent(branch) + '?recursive=1').then(function (tree) {
        var pre = info.path ? info.path.replace(/^\/|\/$/g, '') + '/' : '';
        var files = (tree.tree || []).filter(function (n) {
          return n.type === 'blob' && RE_PL.test(n.path) && (!pre || n.path.indexOf(pre) === 0);
        }).map(function (n) {
          return { path: n.path, size: n.size || 0, url: rawUrl(info.owner, info.repo, branch, n.path) };
        });
        files.sort(function (a, b) {
          var da = a.path.split('/').length, db = b.path.split('/').length;
          return da - db || a.path.localeCompare(b.path);
        });
        return { branch: branch, files: files, truncated: !!tree.truncated };
      });
    });
  }

  // GitHub/Gist/Pastebin vb. sayfa adreslerini ham dosya adresine çevir
  function normalizeUrl(u) {
    u = String(u || '').trim();
    if (u && !/^[a-z]+:\/\//i.test(u)) u = (/^(github\.com|gist\.github\.com|pastebin\.com|www\.dropbox\.com|dropbox\.com|raw\.githubusercontent\.com)/i.test(u) ? 'https://' : 'http://') + u;
    var m = /^https?:\/\/(?:www\.)?github\.com\/([^\/]+)\/([^\/]+)\/(?:blob|raw)\/([^\/]+)\/(.+)$/i.exec(u);
    if (m) return RAW + '/' + m[1] + '/' + m[2] + '/' + m[3] + '/' + m[4];
    m = /^https?:\/\/gist\.github\.com\/([^\/]+)\/([0-9a-f]+)\/?$/i.exec(u);
    if (m) return 'https://gist.githubusercontent.com/' + m[1] + '/' + m[2] + '/raw';
    m = /^https?:\/\/pastebin\.com\/(?!raw\/)(\w+)$/i.exec(u);
    if (m) return 'https://pastebin.com/raw/' + m[1];
    m = /^https?:\/\/(?:www\.)?dropbox\.com\/(.+?)(\?dl=0)?$/i.exec(u);
    if (m) return 'https://dl.dropboxusercontent.com/' + m[1];
    return u;
  }

  return { parse: parse, scan: scan, normalizeUrl: normalizeUrl, rawUrl: rawUrl };
})();
