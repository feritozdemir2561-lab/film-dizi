package app.novatv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Display;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.SurfaceView;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.annotation.NonNull;
import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.TrackSelectionOverride;
import androidx.media3.common.TrackSelectionParameters;
import androidx.media3.common.Tracks;
import androidx.media3.common.VideoSize;
import androidx.media3.common.text.Cue;
import androidx.media3.common.text.CueGroup;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.HttpDataSource;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Nova TV - Android TV kabuğu.
 * Arayüz: Samsung sürümüyle ortak web uygulaması (assets), şeffaf WebView içinde.
 * Video:  WebView'in arkasındaki SurfaceView'de ExoPlayer (Media3) ile oynatılır.
 * Köprü:  JavaScript tarafına "NovaAndroid" adıyla açılır; olaylar NovaNativeEvent() ile geri gönderilir.
 */
public class MainActivity extends Activity {

    private final Handler main = new Handler(Looper.getMainLooper());
    private WebView web;
    private FrameLayout videoBox;
    private SurfaceView surface;
    private ExoPlayer player;
    private AudioManager audio;

    // Oynatma durumu (köprü iş parçacığından okunabilmesi için volatile)
    private volatile int session = 0;
    private volatile String tracksJson = "{\"audio\":[],\"text\":[],\"video\":null}";
    private int rx = 0, ry = 0, rw = 1920, rh = 1080;
    private String aspect = "letter";
    private int videoW = 0, videoH = 0;
    private float pixelRatio = 1f;
    private boolean firstReady = false, triedHls = false, triedUa = false;
    private static final String BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    private JSONObject lastOpen;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        audio = (AudioManager) getSystemService(Context.AUDIO_SERVICE);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        videoBox = new FrameLayout(this);
        videoBox.setBackgroundColor(Color.BLACK);
        videoBox.setVisibility(View.GONE);
        surface = new SurfaceView(this);
        videoBox.addView(surface, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT, Gravity.CENTER));
        root.addView(videoBox, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true); // listeleri her sunucudan indirebilmek için (CORS yok)
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient());
        web.addJavascriptInterface(new Bridge(), "NovaAndroid");
        web.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> { if (r - l != or - ol || b - t != ob - ot) layoutVideo(); });
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        setContentView(root);
        web.loadUrl("file:///android_asset/index.html");
        web.requestFocus();
        main.post(ticker);
    }

    /* ------------------------------------------------------------------ */
    /* Kumanda: geri, medya, kanal ve renkli tuşlar web arayüzüne iletilir */
    /* ------------------------------------------------------------------ */
    private static final Map<Integer, String> KEYS = new HashMap<>();
    static {
        KEYS.put(KeyEvent.KEYCODE_BACK, "back");
        KEYS.put(KeyEvent.KEYCODE_ESCAPE, "back");
        KEYS.put(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, "playpause");
        KEYS.put(KeyEvent.KEYCODE_HEADSETHOOK, "playpause");
        KEYS.put(KeyEvent.KEYCODE_MEDIA_PLAY, "play");
        KEYS.put(KeyEvent.KEYCODE_MEDIA_PAUSE, "pause");
        KEYS.put(KeyEvent.KEYCODE_MEDIA_STOP, "stop");
        KEYS.put(KeyEvent.KEYCODE_MEDIA_FAST_FORWARD, "ff");
        KEYS.put(KeyEvent.KEYCODE_MEDIA_REWIND, "rw");
        KEYS.put(KeyEvent.KEYCODE_MEDIA_NEXT, "next");
        KEYS.put(KeyEvent.KEYCODE_MEDIA_PREVIOUS, "prev");
        KEYS.put(KeyEvent.KEYCODE_CHANNEL_UP, "chup");
        KEYS.put(KeyEvent.KEYCODE_CHANNEL_DOWN, "chdown");
        KEYS.put(KeyEvent.KEYCODE_PAGE_UP, "chup");
        KEYS.put(KeyEvent.KEYCODE_PAGE_DOWN, "chdown");
        KEYS.put(KeyEvent.KEYCODE_PROG_RED, "red");
        KEYS.put(KeyEvent.KEYCODE_PROG_GREEN, "green");
        KEYS.put(KeyEvent.KEYCODE_PROG_YELLOW, "yellow");
        KEYS.put(KeyEvent.KEYCODE_PROG_BLUE, "blue");
        KEYS.put(KeyEvent.KEYCODE_INFO, "info");
        KEYS.put(KeyEvent.KEYCODE_MENU, "info");
        KEYS.put(KeyEvent.KEYCODE_GUIDE, "guide");
        KEYS.put(KeyEvent.KEYCODE_TV_INPUT, "chlist");
        KEYS.put(KeyEvent.KEYCODE_CAPTIONS, "caption");
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        String name = KEYS.get(e.getKeyCode());
        if (name != null) {
            if (e.getAction() == KeyEvent.ACTION_DOWN) js("window.App&&App.key('" + name + "')");
            return true;
        }
        // Yön tuşları, OK ve rakamlar WebView'e normal klavye olayı olarak gider
        return super.dispatchKeyEvent(e);
    }

    /* ------------------------------------------------------------------ */
    /* Video yerleşimi: web arayüzü 1920x1080 koordinat gönderir           */
    /* ------------------------------------------------------------------ */
    private void layoutVideo() {
        int W = web.getWidth(), H = web.getHeight();
        if (W == 0 || H == 0) return;
        float k = W / 1920f;
        int bw = Math.round(rw * k), bh = Math.round(rh * k);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(Math.max(1, bw), Math.max(1, bh));
        lp.leftMargin = Math.round(rx * k);
        lp.topMargin = Math.round(ry * k);
        lp.gravity = Gravity.TOP | Gravity.START;
        videoBox.setLayoutParams(lp);

        int sw = bw, sh = bh;
        int scaling = C.VIDEO_SCALING_MODE_SCALE_TO_FIT;
        if (videoW > 0 && videoH > 0) {
            float va = videoW * pixelRatio / videoH, ba = bw / (float) Math.max(1, bh);
            switch (aspect) {
                case "full": break; // ekranı doldur (uzat)
                case "crop": scaling = C.VIDEO_SCALING_MODE_SCALE_TO_FIT_WITH_CROPPING; break;
                case "origin":
                    sw = Math.min(bw, Math.round(videoW * pixelRatio * k));
                    sh = Math.min(bh, Math.round(videoH * k));
                    break;
                default: // letter / auto: oranı koru
                    if (va > ba) sh = Math.round(bw / va); else sw = Math.round(bh * va);
            }
        }
        surface.setLayoutParams(new FrameLayout.LayoutParams(Math.max(1, sw), Math.max(1, sh), Gravity.CENTER));
        if (player != null) player.setVideoScalingMode(scaling);
    }

    /* ------------------------------------------------------------------ */
    /* ExoPlayer                                                           */
    /* ------------------------------------------------------------------ */
    private void openStream(JSONObject o, boolean forceHls) { openStream(o, forceHls, false); }

    private void openStream(JSONObject o, boolean forceHls, boolean browserUa) {
        releasePlayer();
        lastOpen = o;
        final int sess = o.optInt("sess");
        session = sess;
        firstReady = false;
        triedHls = forceHls;
        triedUa = browserUa;
        videoW = videoH = 0;
        tracksJson = "{\"audio\":[],\"text\":[],\"video\":null}";

        String url = o.optString("url");
        String ua = o.optString("ua", "");
        String ref = o.optString("ref", "");
        int buffer = Math.max(1, o.optInt("buffer", 5));

        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
                .setUserAgent(!ua.isEmpty() ? ua : browserUa ? BROWSER_UA : "Mozilla/5.0 (Linux; Android) NovaTV/1.0 ExoPlayer")
                .setAllowCrossProtocolRedirects(true)
                .setConnectTimeoutMs(15000)
                .setReadTimeoutMs(20000);
        if (!ref.isEmpty()) {
            Map<String, String> h = new HashMap<>();
            h.put("Referer", ref);
            http.setDefaultRequestProperties(h);
        }
        DefaultDataSource.Factory ds = new DefaultDataSource.Factory(this, http);

        int playMs = Math.min(10000, Math.max(1000, buffer * 1000));
        int rebufMs = Math.max(playMs, 3000);
        int minMs = Math.max(15000, rebufMs);
        DefaultLoadControl load = new DefaultLoadControl.Builder()
                .setBufferDurationsMs(minMs, Math.max(50000, minMs), playMs, rebufMs)
                .build();

        DefaultRenderersFactory rf = new DefaultRenderersFactory(this)
                .setEnableDecoderFallback(true)
                .setExtensionRendererMode(DefaultRenderersFactory.EXTENSION_RENDERER_MODE_ON);

        player = new ExoPlayer.Builder(this, rf)
                .setMediaSourceFactory(new DefaultMediaSourceFactory(ds))
                .setLoadControl(load)
                .build();
        player.setVideoSurfaceView(surface);
        player.addListener(new Listener(sess));

        MediaItem.Builder mi = new MediaItem.Builder().setUri(url);
        if (forceHls || o.optBoolean("hls")) mi.setMimeType(MimeTypes.APPLICATION_M3U8);
        long start = o.optLong("start", 0);
        if (start > 0) player.setMediaItem(mi.build(), start); else player.setMediaItem(mi.build());
        player.prepare();
        player.setPlayWhenReady(true);

        videoBox.setVisibility(View.VISIBLE);
        layoutVideo();
    }

    private void releasePlayer() {
        if (player != null) {
            try { player.release(); } catch (Exception ignored) { }
            player = null;
        }
    }

    private void stopStream() {
        session = -1;
        releasePlayer();
        videoBox.setVisibility(View.GONE);
    }

    private class Listener implements Player.Listener {
        private final int sess;
        Listener(int sess) { this.sess = sess; }

        @Override
        public void onPlaybackStateChanged(int state) {
            if (sess != session || player == null) return;
            if (state == Player.STATE_BUFFERING) event(sess, "buffer", "0", "0");
            else if (state == Player.STATE_READY) {
                event(sess, "buffer", "100", "0");
                if (!firstReady) {
                    firstReady = true;
                    long d = player.isCurrentMediaItemLive() ? 0 : Math.max(0, player.getDuration());
                    event(sess, "ready", String.valueOf(d), "0");
                }
            } else if (state == Player.STATE_ENDED) event(sess, "ended", "0", "0");
        }

        @Override
        public void onPlayWhenReadyChanged(boolean playWhenReady, int reason) {
            if (sess == session) event(sess, "playing", playWhenReady ? "1" : "0", "0");
        }

        @Override
        public void onPlayerError(@NonNull PlaybackException error) {
            if (sess != session) return;
            // Uzantısız HLS adresleri için bir kez de HLS olarak dene
            if (!triedHls && lastOpen != null && (error.errorCode == PlaybackException.ERROR_CODE_PARSING_CONTAINER_UNSUPPORTED
                    || error.errorCode == PlaybackException.ERROR_CODE_PARSING_CONTAINER_MALFORMED)) {
                final JSONObject again = lastOpen;
                main.post(() -> openStream(again, true, triedUa));
                return;
            }
            // Sunucu reddettiyse (403 vb.) bir kez de tarayıcı kimliğiyle dene
            String detail = "";
            Throwable c = error.getCause();
            while (c != null && !(c instanceof HttpDataSource.InvalidResponseCodeException)) c = c.getCause();
            if (c != null) {
                HttpDataSource.InvalidResponseCodeException h = (HttpDataSource.InvalidResponseCodeException) c;
                String host = (h.dataSpec != null && h.dataSpec.uri != null) ? h.dataSpec.uri.getHost() : "";
                detail = " · HTTP " + h.responseCode + (host == null || host.isEmpty() ? "" : " · " + host);
                if (!triedUa && lastOpen != null && lastOpen.optString("ua", "").isEmpty()) {
                    final JSONObject again = lastOpen;
                    final boolean hls = triedHls;
                    main.post(() -> openStream(again, hls, true));
                    return;
                }
            }
            event(sess, "error", JSONObject.quote(error.getErrorCodeName() + detail), "0");
        }

        @Override
        public void onVideoSizeChanged(@NonNull VideoSize vs) {
            if (sess != session) return;
            videoW = vs.width; videoH = vs.height;
            pixelRatio = vs.pixelWidthHeightRatio > 0 ? vs.pixelWidthHeightRatio : 1f;
            layoutVideo();
        }

        @Override
        public void onTracksChanged(@NonNull Tracks tracks) {
            if (sess != session) return;
            tracksJson = buildTracks(tracks);
            event(sess, "tracks", "0", "0");
        }

        @Override
        public void onCues(@NonNull CueGroup cueGroup) {
            if (sess != session) return;
            StringBuilder sb = new StringBuilder();
            for (Cue c : cueGroup.cues) {
                if (c.text == null) continue;
                if (sb.length() > 0) sb.append('\n');
                sb.append(c.text);
            }
            event(sess, "subtitle", JSONObject.quote(sb.toString()), "0");
        }
    }

    private String buildTracks(Tracks tracks) {
        try {
            JSONArray au = new JSONArray(), tx = new JSONArray();
            JSONObject vid = null;
            for (int g = 0; g < tracks.getGroups().size(); g++) {
                Tracks.Group grp = tracks.getGroups().get(g);
                for (int i = 0; i < grp.length; i++) {
                    if (!grp.isTrackSupported(i)) continue;
                    Format f = grp.getTrackFormat(i);
                    boolean sel = grp.isTrackSelected(i);
                    int idx = g * 1000 + i;
                    String lang = f.language != null ? f.language : (f.label != null ? f.label : "");
                    String codec = f.sampleMimeType != null ? f.sampleMimeType.replaceAll("^.*/", "").toUpperCase() : "";
                    if (grp.getType() == C.TRACK_TYPE_AUDIO) {
                        au.put(new JSONObject().put("idx", idx).put("lang", lang).put("codec", codec)
                                .put("ch", f.channelCount == Format.NO_VALUE ? 0 : f.channelCount).put("sel", sel));
                    } else if (grp.getType() == C.TRACK_TYPE_TEXT) {
                        tx.put(new JSONObject().put("idx", idx).put("lang", lang).put("codec", codec).put("sel", sel));
                    } else if (grp.getType() == C.TRACK_TYPE_VIDEO && (sel || vid == null)) {
                        vid = new JSONObject().put("w", Math.max(0, f.width)).put("h", Math.max(0, f.height))
                                .put("codec", f.codecs != null ? f.codecs.split("\\.")[0].toUpperCase() : codec)
                                .put("bitrate", Math.max(0, f.bitrate));
                    }
                }
            }
            return new JSONObject().put("audio", au).put("text", tx).put("video", vid == null ? JSONObject.NULL : vid).toString();
        } catch (Exception e) {
            return "{\"audio\":[],\"text\":[],\"video\":null}";
        }
    }

    private void selectTrack(int type, int idx) {
        if (player == null) return;
        TrackSelectionParameters.Builder b = player.getTrackSelectionParameters().buildUpon();
        if (idx < 0) {
            b.setTrackTypeDisabled(type, true);
        } else {
            int g = idx / 1000, i = idx % 1000;
            Tracks t = player.getCurrentTracks();
            if (g >= t.getGroups().size()) return;
            Tracks.Group grp = t.getGroups().get(g);
            b.setTrackTypeDisabled(type, false).setOverrideForType(new TrackSelectionOverride(grp.getMediaTrackGroup(), i));
        }
        player.setTrackSelectionParameters(b.build());
    }

    // Oynatma süresi yarım saniyede bir web arayüzüne bildirilir
    private final Runnable ticker = new Runnable() {
        @Override public void run() {
            if (player != null && session >= 0 && player.isPlaying()) {
                long d = player.isCurrentMediaItemLive() ? 0 : Math.max(0, player.getDuration());
                event(session, "time", String.valueOf(player.getCurrentPosition()), String.valueOf(d));
            }
            main.postDelayed(this, 500);
        }
    };

    /* ------------------------------------------------------------------ */
    /* JavaScript ile iletişim                                             */
    /* ------------------------------------------------------------------ */
    private void js(final String code) {
        main.post(() -> { if (web != null) web.evaluateJavascript(code, null); });
    }

    private void event(int sess, String type, String a, String b) {
        js("window.NovaNativeEvent&&NovaNativeEvent(" + sess + ",'" + type + "'," + a + "," + b + ")");
    }

    private File cacheFile(String key) {
        return new File(getFilesDir(), "cache_" + key.replaceAll("[^A-Za-z0-9_.-]", "_") + ".json");
    }

    /** Web arayüzünün çağırdığı yöntemler (köprü iş parçacığında çalışır). */
    public class Bridge {
        @JavascriptInterface public void open(String json) {
            try { final JSONObject o = new JSONObject(json); main.post(() -> openStream(o, false)); } catch (Exception ignored) { }
        }
        @JavascriptInterface public void stop() { main.post(MainActivity.this::stopStream); }
        @JavascriptInterface public void play() { main.post(() -> { if (player != null) player.play(); }); }
        @JavascriptInterface public void pause() { main.post(() -> { if (player != null) player.pause(); }); }
        @JavascriptInterface public void seek(final double ms) { main.post(() -> { if (player != null) player.seekTo((long) ms); }); }
        @JavascriptInterface public void setSpeed(final double x) { main.post(() -> { if (player != null) player.setPlaybackSpeed((float) x); }); }
        @JavascriptInterface public void setRect(final int x, final int y, final int w, final int h, final String asp) {
            main.post(() -> { rx = x; ry = y; rw = w; rh = h; aspect = asp == null ? "letter" : asp; layoutVideo(); });
        }
        @JavascriptInterface public String tracks() { return tracksJson; }
        @JavascriptInterface public void selectAudio(final int idx) { main.post(() -> selectTrack(C.TRACK_TYPE_AUDIO, idx)); }
        @JavascriptInterface public void selectText(final int idx) { main.post(() -> selectTrack(C.TRACK_TYPE_TEXT, idx)); }

        @JavascriptInterface public int getVolume() {
            int max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            return max > 0 ? Math.round(audio.getStreamVolume(AudioManager.STREAM_MUSIC) * 100f / max) : 0;
        }
        @JavascriptInterface public void setVolume(int v) {
            int max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            audio.setStreamVolume(AudioManager.STREAM_MUSIC, Math.round(Math.max(0, Math.min(100, v)) * max / 100f), AudioManager.FLAG_SHOW_UI);
        }
        @JavascriptInterface public boolean isMuted() {
            return Build.VERSION.SDK_INT >= 23 ? audio.isStreamMute(AudioManager.STREAM_MUSIC) : audio.getStreamVolume(AudioManager.STREAM_MUSIC) == 0;
        }
        @JavascriptInterface public void setMute(boolean m) {
            if (Build.VERSION.SDK_INT >= 23) audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, m ? AudioManager.ADJUST_MUTE : AudioManager.ADJUST_UNMUTE, AudioManager.FLAG_SHOW_UI);
        }

        @JavascriptInterface public void showKeyboard() {
            main.post(() -> {
                web.requestFocus();
                InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
                if (imm != null) imm.showSoftInput(web, InputMethodManager.SHOW_IMPLICIT);
            });
        }

        @JavascriptInterface public String deviceInfo() {
            try {
                JSONObject o = new JSONObject();
                o.put("model", Build.MODEL).put("maker", Build.MANUFACTURER).put("android", Build.VERSION.RELEASE);
                try { PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0); o.put("version", pi.versionName); } catch (Exception ignored) { }
                Display d = getWindowManager().getDefaultDisplay();
                boolean uhd = false, hdr = false;
                if (Build.VERSION.SDK_INT >= 23) {
                    for (Display.Mode m : d.getSupportedModes()) if (Math.max(m.getPhysicalWidth(), m.getPhysicalHeight()) >= 3840) uhd = true;
                }
                if (Build.VERSION.SDK_INT >= 24 && d.getHdrCapabilities() != null) hdr = d.getHdrCapabilities().getSupportedHdrTypes().length > 0;
                o.put("uhd", uhd).put("hdr", hdr);
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }

        // Liste önbelleği: uygulamanın kendi depolama alanı (büyük listeler için)
        @JavascriptInterface public String cacheGet(String key) {
            File f = cacheFile(key);
            if (!f.exists()) return null;
            try (InputStream in = new FileInputStream(f)) {
                byte[] buf = new byte[(int) f.length()];
                int off = 0, n;
                while (off < buf.length && (n = in.read(buf, off, buf.length - off)) > 0) off += n;
                return new String(buf, 0, off, StandardCharsets.UTF_8);
            } catch (Exception e) { return null; }
        }
        @JavascriptInterface public void cachePut(String key, String value) {
            try (OutputStream out = new FileOutputStream(cacheFile(key))) { out.write(value.getBytes(StandardCharsets.UTF_8)); } catch (Exception ignored) { }
        }
        @JavascriptInterface public void cacheDel(String key) { //noinspection ResultOfMethodCallIgnored
            cacheFile(key).delete(); }
        @JavascriptInterface public void cacheClear() {
            File[] fs = getFilesDir().listFiles();
            if (fs != null) for (File f : fs) if (f.getName().startsWith("cache_")) //noinspection ResultOfMethodCallIgnored
                f.delete();
        }

        @JavascriptInterface public void exit() { main.post(MainActivity.this::finish); }
    }

    /* ------------------------------------------------------------------ */
    /* Yaşam döngüsü                                                       */
    /* ------------------------------------------------------------------ */
    @Override
    protected void onPause() {
        super.onPause();
        if (player != null) player.pause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) { web.onResume(); web.requestFocus(); }
    }

    @Override
    protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        releasePlayer();
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
