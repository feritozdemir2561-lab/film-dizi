# Nova TV — Samsung Tizen TV ve Android TV için film, dizi ve canlı TV oynatıcı

Nova TV, M3U/M3U8 listelerinden ve GitHub depolarından film, dizi ve canlı TV izlemek için
yapılmış bir uygulamadır. **Samsung Smart TV (Tizen)** ve **Android TV / TV kutuları** aynı kodu kullanır:
arayüzde yaptığınız bir değişiklik iki platforma birden yansır. Kumandayla kullanılmak üzere tasarlandı.

## Özellikler

**İçerik**
- M3U / M3U8 listesi ekleme (adres ile). GitHub, Gist, Pastebin ve Dropbox sayfa adresleri ham dosya adresine otomatik çevrilir.
- **GitHub deposu ekleme:** `kullanici/depo` veya `github.com/...` yazın. Uygulama depodaki tüm `.m3u/.m3u8` dosyalarını bulur, istediklerinizi seçersiniz. Depo tek kaynak olarak kaydedilir ve birlikte yenilenir.
- Hazır, ücretsiz ve yasal listeler (iptv-org, Free-TV).
- Uygulamayla hazır gelen listeler (YouTube Canlı Kanallar, Eski Türk Filmleri, Sevdiğim Sensin) ilk açılışta otomatik eklenir. Listeyi değiştirmek için `web/js/defaults.js` dosyasını düzenleyin.
- Kanallar, filmler ve diziler **otomatik ayrılır** (Xtream `/movie/` `/series/` adresleri, grup adları, `S01E02`, `1x02`, `3. Sezon 12. Bölüm` gibi isimler). Yanlış ayrılan liste için tür elle sabitlenebilir.
- Diziler sezon ve bölümlere göre gruplanır. Kaldığınız bölüm hatırlanır, sonraki bölüm otomatik başlar.
- Favoriler, son izlenenler, “izlemeye devam et”, kaldığı yerden devam.
- Yayın akışı (EPG/XMLTV): listedeki `x-tvg-url` adresinden veya ayarlardan. `.gz` dosyaları desteklenir (2021 ve sonrası TV’ler).
- Kanal, film ve dizi arama. Listeler TV’de önbelleğe alınır, arka planda otomatik yenilenir.

**Oynatıcı**
- Yerel oynatıcı: Samsung’da **AVPlay**, Android’de **ExoPlayer**. HLS, DASH, MP4, MKV, TS; **4K UHD**, HDR, HEVC.
- Kalite seçimi: HLS yayınlarında 4K / 1440p / 1080p / 720p / 480p / 360p veya otomatik.
- Çoklu ses izi ve altyazı seçimi, tercih edilen ses ve altyazı dili otomatik seçilir.
- En-boy oranı (orijinal / doldur / yakınlaştır / gerçek boyut / otomatik), oynatma hızı, uyku zamanlayıcısı.
- Canlı TV’de küçük pencerede önizleme, CH+/CH− ve ▲▼ ile kanal değiştirme, rakam tuşlarıyla kanal numarası, kanal listesi paneli.
- Kopan canlı yayına otomatik yeniden bağlanma; kanal başına User-Agent (`#EXTVLCOPT`) desteği.

**Ayarlar**
- **Video:** oynatıcı motoru, varsayılan kalite, 4K modu, arabellek, yeniden bağlanma, devam etme, ileri/geri sarma adımı.
- **Ses:** ses seviyesi, sessiz, tercih edilen ses dili.
- **Görüntü:** en-boy oranı, karartma (gece modu), göz koruma (sıcak ton), parlaklık, kontrast ve doygunluk (son üçü HTML5 motorunda).
- **Altyazı:** aç/kapat, dil, boyut, renk, arka plan, konum (önizlemeli).
- **Arayüz ve menü:** Türkçe/English, 4 tema, 7 vurgu rengi, afiş boyutu, açılış ekranı (son kanalı otomatik açma dahil), önizleme, kontrol çubuğu süresi, saat, animasyonlar.
- **Ebeveyn kontrolü:** 4 haneli PIN, yetişkin kategorilerini gizleme, ayarları kilitleme.
- **Listeler ve EPG / Gelişmiş:** otomatik yenileme, EPG adresi, GitHub token, özel User-Agent, zaman aşımı, önbellek ve geçmiş temizleme, sıfırlama.
- **Hakkında:** TV modeli, yazılım sürümü, 4K/HDR desteği.

## Kumanda kısayolları

| Tuş | Menüde | Oynatırken |
|---|---|---|
| OK | Seç / önizle | Kontrol çubuğu |
| ◀ ▶ | Gezin | Film/dizi: ileri-geri sar · Canlı: ◀ kanal listesi |
| ▲ ▼ | Gezin | Canlı TV’de kanal değiştir |
| CH + / − | Sayfa kaydır | Kanal değiştir |
| 0–9 | Kanal numarasına git | Kanal numarasına git |
| Kırmızı | Favori ekle/çıkar | Ses izi |
| Yeşil | — | Altyazı |
| Sarı | Favori ekle/çıkar | Kalite |
| Mavi | — | Görüntü / en-boy oranı |
| INFO | — | Yayın bilgisi |
| ▶❚❚ ■ ⏩ ⏪ | — | Oynat/duraklat, durdur, sar |
| GERİ | Bir adım geri / menü | Kontrolleri gizle / çık |

## Samsung TV’ye kurulum (Tizen)

Samsung, mağaza dışı uygulamaların geliştirici sertifikasıyla imzalanmasını şart koşar. Bu işlem bir kez yapılır.

1. **Tizen Studio’yu kurun:** https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html
   Package Manager’dan *TV Extensions* ve *Samsung Certificate Extension* paketlerini de kurun.
2. **TV’de Geliştirici Modu’nu açın:** TV’de *Uygulamalar* ekranını açın, kumandada sırayla **1 2 3 4 5** tuşlarına basın.
   *Developer mode* seçeneğini **On** yapın, *Host PC IP* alanına bilgisayarınızın IP adresini yazın ve TV’yi yeniden başlatın.
3. **TV’yi bağlayın:** Tizen Studio’da *Tools › Device Manager › Remote Device Manager* ile TV’nin IP adresini ekleyip bağlanın.
4. **Sertifika oluşturun:** *Tools › Certificate Manager* içinde **Samsung** türünde, **TV** için yeni bir profil oluşturun (Samsung hesabıyla giriş istenir). TV bağlıyken TV’nin kimliği (DUID) sertifikaya otomatik eklenir.
5. **Projeyi açın:** *File › Import › Tizen › Tizen Project* ile **`web`** klasörünü içe aktarın (veya *New Tizen Project › TV › Web › Basic Project* oluşturup `web` klasörünün içeriğini içine kopyalayın).
6. **Çalıştırın:** Proje üzerinde sağ tıklayın, *Run As › Tizen Web Application*. Uygulama TV’ye kurulur ve açılır. Sonrasında TV’nin uygulamalar listesinde **Nova TV** olarak kalır.

Komut satırından kurmak isterseniz:

```bash
tizen package -t wgt -s SERTIFIKA_PROFIL_ADI -- /yol/nova/web
sdb connect TV_IP_ADRESI
tizen install -n NovaTV.wgt -t CIHAZ_ADI     # cihaz adı: sdb devices
```

**Desteklenen TV’ler:** 2018 ve sonrası Samsung Tizen TV’ler (Tizen 4.0+). 4K ve HDR oynatma için TV panelinin de bunları desteklemesi gerekir.

## Bilgisayarda deneme

`web/index.html` dosyasını Chrome’da açabilirsiniz. Bu durumda AVPlay yerine HTML5 oynatıcı kullanılır. Ok tuşları, Enter ve Esc/Backspace (geri) çalışır. F1–F4 renkli tuşların, `I` tuşu INFO’nun yerini tutar. Tarayıcıda bazı sunucular CORS nedeniyle liste vermeyebilir; TV’de bu kısıtlama yoktur.

## Android TV / TV kutusu (APK)

Android sürümü aynı arayüzü kullanır. Oynatıcı olarak Google’ın **ExoPlayer**’ı (Media3) çalışır: HLS, DASH, MKV, MP4 ve TS dosyalarını, kutu destekliyorsa 4K/HDR’ı ve ses/altyazı izi seçimini destekler. Android 5.0 ve üzeri her TV kutusunda, Android TV / Google TV cihazında çalışır. Uygulama TV ana ekranında afişiyle görünür.

### APK’yı GitHub ile otomatik almak (bilgisayara bir şey kurmadan)

1. https://github.com adresinde ücretsiz hesap açın ve **New repository** ile yeni bir depo oluşturun (örneğin `nova-tv`). Depo **Public** veya **Private** olabilir.
2. Depo sayfasında **uploading an existing file** bağlantısına tıklayın. Bu zip’in içindeki **tüm klasör ve dosyaları** sürükleyip bırakın ve **Commit changes** deyin.
   > Gizli klasörler (`.github`) bazı bilgisayarlarda görünmez. Görünmüyorsa: Windows’ta Gezgin › Görünüm › Gizli öğeler; macOS’ta Finder’da ⌘⇧. tuşları.
   > Actions sekmesinde iş görünmüyorsa `.github` klasörü yüklenmemiştir. Depoda **Add file › Create new file** deyin, dosya adına `.github/workflows/android.yml` yazın, zip’teki aynı dosyanın içeriğini yapıştırıp kaydedin.
3. **Actions** sekmesini açın. “Android APK” işi kendiliğinden başlar ve yaklaşık 5 dakika sürer. Yeşil tik çıkınca APK hazırdır.
4. APK’nın kalıcı indirme adresi:
   `https://github.com/KULLANICI_ADINIZ/nova-tv/releases/latest/download/NovaTV.apk`
   (Depo Private ise bu adres yalnızca GitHub’a giriş yapılmışken çalışır. TV kutusundan doğrudan indirmek için depoyu Public yapın.)

Her yeni değişiklik yüklediğinizde yeni bir APK derlenir. Aynı imza anahtarı kullanıldığı için yeni sürüm eskisinin üzerine, ayarlar ve listeler silinmeden kurulur.

### APK’yı Android Studio ile almak

`android` klasörünü Android Studio’da açın, Gradle eşitlemesini bekleyin ve **Build › Build App Bundle(s) / APK(s) › Build APK(s)** deyin. Dosya `android/app/build/outputs/apk/` altında oluşur.

### TV kutusuna kurmak

En kolay yol **Downloader** uygulamasıdır (Google Play’de “Downloader by AFTVnews”):

1. Kutuda **Ayarlar › Cihaz tercihleri › Güvenlik ve kısıtlamalar › Bilinmeyen kaynaklar** bölümünden Downloader’a izin verin. Menü adı markaya göre değişebilir.
2. Downloader’ı açın, yukarıdaki APK adresini yazın, indirip **Yükle** deyin.

Diğer yollar:
- **USB bellek:** APK’yı belleğe kopyalayın, kutuda bir dosya yöneticisiyle (ör. File Commander, X-plore) açıp yükleyin.
- **adb:** Kutuda Geliştirici seçenekleri › USB/ağ hata ayıklamayı açın, sonra bilgisayardan:
  ```bash
  adb connect KUTU_IP_ADRESI
  adb install -r NovaTV.apk
  ```

### Android kumandası

Yön tuşları, OK ve rakamlar her kumandada çalışır. Geri, oynat/duraklat, ileri/geri sar, CH +/−, renkli tuşlar ve INFO kumandanızda varsa çalışır. Renkli tuşu olmayan kumandalarda **MENU** tuşu INFO görevi görür, ses ve altyazı seçimi oynatıcıdaki düğmelerden yapılır.

## Bilinmesi gerekenler

- **Resim modu, HDR tonu, ses çıkışı ve Dolby ayarları** TV’nin veya kutunun sistem menüsündedir; uygulamalara açık değildir. Uygulama içindeki görüntü ayarları (karartma, sıcak ton, en-boy oranı) her motorda, parlaklık, kontrast ve doygunluk ise HTML5 motorunda çalışır.
- Bir yayının açılıp açılmaması sunucuya ve kodeğe bağlıdır. Ucuz TV kutularının bazılarında AC3/DTS ses veya HEVC video çözücüsü bulunmayabilir. Açılmayan yayınlarda *Ayarlar › Video › Oynatıcı motoru* değiştirilerek denenebilir.
- Kalite seçimi, birden çok kalite sunan HLS (`.m3u8`) yayınlarında görünür. Tek kaliteli yayında yalnızca mevcut çözünürlük gösterilir.
- GitHub’ın anonim istek sınırı saatte 60’tır. Çok depo tarayacaksanız *Ayarlar › Listeler ve EPG* bölümüne bir GitHub token ekleyin.
- Uygulama yalnızca bir oynatıcıdır, içerik barındırmaz. Yalnızca izleme hakkınız olan listeleri ekleyin.

## Dosya yapısı

```
web/                     Ortak arayüz — aynı zamanda Tizen Studio projesi
  config.xml             Tizen yapılandırması (izinler: internet, AVPlay, kumanda, ses)
  index.html, icon.png
  css/style.css          Arayüz (1920×1080 tasarım, eski TV’ler için yedek stiller)
  js/i18n.js             Türkçe / İngilizce metinler
  js/storage.js          Ayarlar, favoriler, geçmiş, önbellek
  js/defaults.js         Uygulamayla hazır gelen listeler
  js/m3u.js              M3U ayrıştırıcı ve film/dizi/canlı sınıflandırıcı
  js/github.js           GitHub deposu tarama ve adres çevirme
  js/epg.js              XMLTV yayın akışı
  js/library.js          Kütüphane: kaynakları yükler, grupları ve dizileri kurar
  js/player.js           AVPlay / ExoPlayer / HTML5 oynatıcı motoru
  js/keys.js, js/ui.js   Kumanda tuşları, odak yönetimi, sanal ızgara, diyaloglar
  js/screens.js          Ana sayfa, Canlı TV, Filmler, Diziler, Arama, Listeler
  js/settings.js         Ayarlar ekranı
  js/playerui.js         Tam ekran oynatıcı arayüzü
  js/app.js              Uygulama kabuğu ve yönlendirme
android/                 Android Studio / Gradle projesi
  app/src/main/java/app/novatv/MainActivity.java   WebView + ExoPlayer köprüsü
  app/build.gradle       web/ klasörünü APK’ya ekler
  keystore/              APK imza anahtarı (güncellemelerin üzerine kurulabilmesi için sabit)
.github/workflows/android.yml   GitHub’da otomatik APK derleme ve yayınlama
```

> İmza anahtarının şifresi `android/app/build.gradle` içinde açıkça yazılıdır. Kişisel kullanım için sorun değildir. Uygulamayı başkalarına dağıtacaksanız kendi anahtarınızı oluşturun (`keytool -genkeypair ...`).
