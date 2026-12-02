package ao.mentoria.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * MENTOR IA — contentor nativo Android.
 * A interface corre num WebView a partir dos ficheiros da própria app (funciona sem Internet).
 * A ponte "AndroidBridge" dá acesso a: voz (síntese em português), gravação de áudio WAV,
 * ditado, câmara, leitura de páginas web e gravação de ficheiros em Transferências.
 * Nenhuma chave de API existe nesta app.
 */
public class MainActivity extends Activity {
    private static final String START = "https://appassets.androidplatform.net/assets/index.html";
    private static final String FOLDER = "MENTOR IA";
    private static final int PICK_FILE = 41;
    private static final int TAKE_PHOTO = 42;
    private static final int SPEECH = 43;
    private static final int MAX_PAGE_BYTES = 3 * 1024 * 1024;

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private Uri photoUri;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private final ArrayList<Runnable> ttsPending = new ArrayList<>();
    private final Map<String, File> audioFiles = new HashMap<>();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        web.setBackgroundColor(0xFF101A33);
        setContentView(web);

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(true);

        web.addJavascriptInterface(new Bridge(), "AndroidBridge");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                // links externos (fontes, referências) abrem no navegador do telemóvel
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); }
                catch (Exception e) { toast("Não foi encontrada uma aplicação para abrir este link"); }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                boolean image = false;
                String[] acc = params.getAcceptTypes();
                if (acc != null) for (String a : acc) if (a != null && a.startsWith("image")) image = true;
                if (image && params.isCaptureEnabled()) {
                    if (openCamera()) return true;
                }
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(image ? "image/*" : "*/*");
                if (!image && acc != null) {
                    ArrayList<String> mimes = new ArrayList<>();
                    for (String a : acc) {
                        if (a == null) continue;
                        for (String part : a.split(",")) {
                            String m = mimeFor(part.trim());
                            if (m != null && !mimes.contains(m)) mimes.add(m);
                        }
                    }
                    if (!mimes.isEmpty()) i.putExtra(Intent.EXTRA_MIME_TYPES, mimes.toArray(new String[0]));
                }
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(Intent.createChooser(i, image ? "Escolher fotografia" : "Escolher ficheiro"), PICK_FILE);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });

        initTts();

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(START);
    }

    private static String mimeFor(String accept) {
        if (accept.isEmpty()) return null;
        if (accept.contains("/")) return accept;
        switch (accept.toLowerCase(Locale.ROOT)) {
            case ".pdf": return "application/pdf";
            case ".docx": return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            case ".pptx": return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
            case ".json": return "application/json";
            default: return null;
        }
    }

    private boolean openCamera() {
        try {
            File dir = new File(getCacheDir(), "camera");
            if (!dir.exists() && !dir.mkdirs()) return false;
            File f = new File(dir, "foto-" + System.currentTimeMillis() + ".jpg");
            photoUri = FileProvider.getUriForFile(this, getPackageName() + ".files", f);
            Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            cam.putExtra(MediaStore.EXTRA_OUTPUT, photoUri);
            cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(cam, TAKE_PHOTO);
            return true;
        } catch (Exception e) {
            photoUri = null;
            return false;
        }
    }

    // ---------------- Síntese de voz ----------------
    private void initTts() {
        tts = new TextToSpeech(this, status -> {
            if (status != TextToSpeech.SUCCESS) return;
            int r = tts.setLanguage(new Locale("pt", "PT"));
            if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts.setLanguage(new Locale("pt", "BR"));
            }
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { if (!id.startsWith("file:")) js("onTtsEvent", id, "start"); }
                @Override public void onDone(String id) {
                    if (id.startsWith("file:")) finishAudioFile(id, true);
                    else js("onTtsEvent", id, "done");
                }
                @Override public void onError(String id) {
                    if (id.startsWith("file:")) finishAudioFile(id, false);
                    else js("onTtsEvent", id, "erro");
                }
            });
            synchronized (ttsPending) {
                ttsReady = true;
                for (Runnable p : ttsPending) p.run();
                ttsPending.clear();
            }
        });
    }

    private void whenTtsReady(Runnable r) {
        synchronized (ttsPending) {
            if (ttsReady) r.run();
            else ttsPending.add(r);
        }
    }

    private void applyVoice(String voiceName) {
        if (voiceName == null || voiceName.isEmpty() || Build.VERSION.SDK_INT < 21) return;
        try {
            for (Voice v : tts.getVoices()) {
                if (v.getName().equals(voiceName)) { tts.setVoice(v); return; }
            }
        } catch (Exception ignored) { }
    }

    private void finishAudioFile(String id, boolean ok) {
        File f;
        synchronized (audioFiles) { f = audioFiles.remove(id); }
        String name = id.substring(5);
        if (!ok || f == null || !f.exists() || f.length() == 0) { js("onTtsFileSaved", name, false); return; }
        try {
            byte[] bytes = readAll(new FileInputStream(f), 200 * 1024 * 1024);
            writeToDownloads(name, bytes, "audio/wav", false);
            js("onTtsFileSaved", name, true);
        } catch (Exception e) {
            js("onTtsFileSaved", name, false);
        }
    }

    // ---------------- Resultados de outras actividades ----------------
    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == PICK_FILE && fileCallback != null) {
            Uri[] result = null;
            if (resultCode == RESULT_OK && data != null) {
                ClipData clip = data.getClipData();
                if (clip != null && clip.getItemCount() > 0) {
                    result = new Uri[clip.getItemCount()];
                    for (int k = 0; k < clip.getItemCount(); k++) result[k] = clip.getItemAt(k).getUri();
                } else if (data.getData() != null) {
                    result = new Uri[]{data.getData()};
                }
            }
            fileCallback.onReceiveValue(result);
            fileCallback = null;
            return;
        }
        if (requestCode == TAKE_PHOTO && fileCallback != null) {
            fileCallback.onReceiveValue(resultCode == RESULT_OK && photoUri != null ? new Uri[]{photoUri} : null);
            fileCallback = null;
            photoUri = null;
            return;
        }
        if (requestCode == SPEECH) {
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> res = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (res != null && !res.isEmpty()) { js("onSpeechResult", res.get(0)); return; }
            }
            js("onSpeechError", "Não foi reconhecida nenhuma fala.");
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        // Fecha primeiro a janela aberta, depois recua no ecrã, depois volta ao Início; só depois sai
        web.evaluateJavascript("(function(){return window.voltar?window.voltar():''})()",
                value -> { if (value == null || !value.contains("x")) finish(); });
    }

    @Override
    protected void onDestroy() {
        if (tts != null) { tts.stop(); tts.shutdown(); }
        if (web != null) web.destroy();
        super.onDestroy();
    }

    // ---------------- Utilidades ----------------
    private void toast(String msg) {
        runOnUiThread(() -> Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show());
    }

    /** Chama uma função JavaScript global com argumentos (texto ou booleanos) de forma segura. */
    private void js(String fn, Object... args) {
        StringBuilder sb = new StringBuilder("window.").append(fn).append("&&window.").append(fn).append("(");
        for (int i = 0; i < args.length; i++) {
            if (i > 0) sb.append(',');
            Object a = args[i];
            if (a instanceof Boolean) sb.append(((Boolean) a) ? "true" : "false");
            else sb.append(JSONObject.quote(String.valueOf(a)));
        }
        sb.append(")");
        final String code = sb.toString();
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript(code, null); });
    }

    private static byte[] readAll(InputStream in, int max) throws Exception {
        try (InputStream is = in; ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[16384];
            int n, total = 0;
            while ((n = is.read(buf)) > 0) {
                total += n;
                if (total > max) throw new Exception("demasiado grande");
                bos.write(buf, 0, n);
            }
            return bos.toByteArray();
        }
    }

    /** Guarda em Transferências › MENTOR IA (Android 10+) e opcionalmente abre a partilha. */
    private void writeToDownloads(String name, byte[] bytes, String mime, boolean share) throws Exception {
        boolean savedPublic = false;
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Downloads.DISPLAY_NAME, name);
            v.put(MediaStore.Downloads.MIME_TYPE, mime);
            v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + FOLDER);
            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (uri != null) {
                try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                    if (os != null) { os.write(bytes); savedPublic = true; }
                }
            }
        }
        File dir = new File(getCacheDir(), "partilha");
        if (!dir.exists()) dir.mkdirs();
        File f = new File(dir, name);
        try (FileOutputStream fos = new FileOutputStream(f)) { fos.write(bytes); }
        final Uri shareUri = FileProvider.getUriForFile(this, getPackageName() + ".files", f);
        final boolean pub = savedPublic;
        runOnUiThread(() -> {
            if (pub) Toast.makeText(MainActivity.this, "Guardado em Transferências › " + FOLDER, Toast.LENGTH_LONG).show();
            if (share || !pub) {
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType(mime);
                send.putExtra(Intent.EXTRA_STREAM, shareUri);
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try { startActivity(Intent.createChooser(send, "Partilhar " + name)); } catch (Exception ignored) { }
            }
        });
    }

    private static String safeName(String name) {
        String n = name == null ? "ficheiro" : name.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
        return n.isEmpty() ? "ficheiro" : n;
    }

    // ---------------- Ponte JavaScript ----------------
    private class Bridge {
        @JavascriptInterface
        public void save(String name, String base64, String mime) {
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                writeToDownloads(safeName(name), bytes, mime, true);
            } catch (Exception e) {
                toast("Não foi possível guardar o ficheiro");
            }
        }

        @JavascriptInterface
        public void speak(final String text, final double rate, final String id, final String voice) {
            whenTtsReady(() -> {
                applyVoice(voice);
                tts.setSpeechRate((float) Math.max(0.5, Math.min(2.0, rate)));
                Bundle b = new Bundle();
                int r = tts.speak(text, TextToSpeech.QUEUE_FLUSH, b, id);
                if (r != TextToSpeech.SUCCESS) js("onTtsEvent", id, "erro");
            });
        }

        @JavascriptInterface
        public void stopSpeaking() {
            if (tts != null && ttsReady) tts.stop();
        }

        @JavascriptInterface
        public String ttsVoices() {
            JSONArray out = new JSONArray();
            try {
                if (tts != null && ttsReady && tts.getVoices() != null) {
                    for (Voice v : tts.getVoices()) {
                        Locale l = v.getLocale();
                        if (l == null || !"pt".equals(l.getLanguage())) continue;
                        JSONObject o = new JSONObject();
                        o.put("name", v.getName());
                        o.put("lang", l.toLanguageTag());
                        o.put("local", !v.isNetworkConnectionRequired());
                        out.put(o);
                    }
                }
            } catch (Exception ignored) { }
            return out.toString();
        }

        @JavascriptInterface
        public void saveSpeech(final String text, final double rate, final String name, final String voice) {
            whenTtsReady(() -> {
                try {
                    File dir = new File(getCacheDir(), "audio");
                    if (!dir.exists()) dir.mkdirs();
                    String fname = safeName(name);
                    File f = new File(dir, fname);
                    String id = "file:" + fname;
                    synchronized (audioFiles) { audioFiles.put(id, f); }
                    applyVoice(voice);
                    tts.setSpeechRate((float) Math.max(0.5, Math.min(2.0, rate)));
                    int r = tts.synthesizeToFile(text, new Bundle(), f, id);
                    if (r != TextToSpeech.SUCCESS) finishAudioFile(id, false);
                } catch (Exception e) {
                    js("onTtsFileSaved", name, false);
                }
            });
        }

        @JavascriptInterface
        public void listen(final String lang) {
            runOnUiThread(() -> {
                Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang == null || lang.isEmpty() ? "pt-PT" : lang);
                i.putExtra(RecognizerIntent.EXTRA_PROMPT, "Fale agora…");
                i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                try { startActivityForResult(i, SPEECH); }
                catch (ActivityNotFoundException e) { js("onSpeechError", "O reconhecimento de voz não está disponível neste telemóvel."); }
            });
        }

        @JavascriptInterface
        public void fetchUrl(final String url, final String id) {
            new Thread(() -> {
                HttpURLConnection c = null;
                try {
                    String current = url;
                    for (int hop = 0; hop < 5; hop++) {
                        URL u = new URL(current);
                        String proto = u.getProtocol();
                        if (!"https".equals(proto) && !"http".equals(proto)) throw new Exception("Endereço não suportado.");
                        c = (HttpURLConnection) u.openConnection();
                        c.setInstanceFollowRedirects(false);
                        c.setConnectTimeout(15000);
                        c.setReadTimeout(20000);
                        c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) MentorIA/1.0");
                        c.setRequestProperty("Accept", "text/html,application/xhtml+xml,text/plain;q=0.9");
                        c.setRequestProperty("Accept-Language", "pt-PT,pt;q=0.9");
                        int code = c.getResponseCode();
                        if (code >= 300 && code < 400 && c.getHeaderField("Location") != null) {
                            current = new URL(u, c.getHeaderField("Location")).toString();
                            c.disconnect();
                            continue;
                        }
                        if (code >= 400) throw new Exception("A página respondeu com o erro " + code + ".");
                        String ct = c.getContentType() == null ? "" : c.getContentType().toLowerCase(Locale.ROOT);
                        if (!ct.isEmpty() && !ct.contains("html") && !ct.contains("text")) throw new Exception("O link não aponta para uma página de texto (" + ct + ").");
                        Charset cs = Charset.forName("UTF-8");
                        Matcher m = Pattern.compile("charset=([\\w-]+)").matcher(ct);
                        if (m.find()) { try { cs = Charset.forName(m.group(1)); } catch (Exception ignored) { } }
                        byte[] body = readAll(c.getInputStream(), MAX_PAGE_BYTES);
                        js("onUrlFetched", id, true, new String(body, cs));
                        return;
                    }
                    throw new Exception("Demasiados redireccionamentos.");
                } catch (Exception e) {
                    js("onUrlFetched", id, false, e.getMessage() == null ? "Falha ao obter a página." : e.getMessage());
                } finally {
                    if (c != null) c.disconnect();
                }
            }).start();
        }
    }
}
