/* Nova TV - uygulamayla hazır gelen listeler.
 * İlk açılışta otomatik eklenir ve Listeler › Hazır listeler menüsünde de görünür.
 * kind: 'auto' | 'live' | 'movie' | 'series' (içerik türünü sabitler) */
var NOVA_DEFAULTS = [
  { name: 'YouTube Canlı Kanallar', url: 'https://xbyte.movie-yt.workers.dev/YouTube.m3u', kind: 'live', sub: 'YouTube' },
  { name: 'Eski Türk Filmleri', url: 'https://xbyte.movie-yt.workers.dev/YouTube.php?ID=@EskiT%C3%BCrkFilmleri&type=Film', kind: 'movie', sub: 'YouTube' },
  { name: 'Sevdiğim Sensin', url: 'https://xbyte.movie-yt.workers.dev/YouTube.php?ID=@sevdigimsensinresmi&type=Dizi', kind: 'series', sub: 'YouTube' }
];

/* Uzaktan liste dosyası: GitHub deposundaki listeler.txt.
 * Bilgisayardan/telefondan bu dosyaya satır ekleyin; uygulama her açılışta eşitler.
 * Ayarlar › Listeler ve EPG bölümünden değiştirilebilir. */
var NOVA_REMOTE_LIST = 'https://raw.githubusercontent.com/feritozdemir2561-lab/film-dizi/main/listeler.txt';
