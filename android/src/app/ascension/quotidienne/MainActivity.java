package app.ascension.quotidienne;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.os.Handler;
import android.os.Looper;
import java.util.HashMap;
import java.util.Map;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    static final int REQ_EXPORT = 10;
    static final int REQ_IMPORT = 11;
    /** Adresse locale sécurisée : les fichiers de l'app sont servis depuis les assets (origine https stable). */
    static final String HOST = "appassets.androidplatform.net";
    static final String APP_URL = "https://" + HOST + "/index.html";
    static final String MIGRATE_URL = "file:///android_asset/migrate.html";

    WebView web;
    String pendingExport;
    ValueCallback<Uri[]> pendingChooser;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xFF0E1222);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(this), "AscensionAndroid");
        web.setWebViewClient(new Client(this));
        web.setWebChromeClient(new Chrome(this));
        setContentView(web);
        if (state != null) web.restoreState(state);
        else if (needsMigration()) startMigration();
        else web.loadUrl(APP_URL);

        ReminderReceiver.schedule(this);
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        // Recalcule la page (changement de jour pendant que l'app était en arrière-plan).
        if (web != null) web.evaluateJavascript("document.dispatchEvent(new Event('visibilitychange'))", null);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    SharedPreferences prefs() { return getSharedPreferences(ReminderReceiver.PREFS, Context.MODE_PRIVATE); }

    /** Les versions 1.0 à 1.3 stockaient la progression sous file:// : on la récupère une seule fois. */
    boolean needsMigration() { return !prefs().getBoolean("migrated", false); }

    void startMigration() {
        web.loadUrl(MIGRATE_URL);
        new Handler(Looper.getMainLooper()).postDelayed(new Finish(this), 4000); // secours si la page ne répond pas
    }

    void finishMigration() {
        if (prefs().getBoolean("migrated", false) && APP_URL.equals(web.getUrl())) return;
        prefs().edit().putBoolean("migrated", true).apply();
        web.loadUrl(APP_URL);
    }

    static class Finish implements Runnable {
        private final MainActivity act;
        Finish(MainActivity a) { act = a; }
        @Override public void run() { if (!APP_URL.equals(act.web.getUrl())) act.finishMigration(); }
    }

    static String mimeOf(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    /** Sert un fichier des assets pour l'adresse locale ; null si ce n'est pas une adresse de l'app. */
    static WebResourceResponse serveAsset(Context ctx, Uri u) {
        if (u == null || !"https".equals(u.getScheme()) || !HOST.equals(u.getHost())) return null;
        String path = u.getPath();
        if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
        path = path.substring(1);
        if (path.contains("..")) return new WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", new HashMap<String, String>(), null);
        try {
            InputStream in = ctx.getAssets().open(path);
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-cache");
            String mime = mimeOf(path);
            return new WebResourceResponse(mime, mime.startsWith("text/") || mime.endsWith("javascript") || mime.endsWith("json") ? "utf-8" : null, 200, "OK", h, in);
        } catch (Exception e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), null);
        }
    }

    /** Ouvre le sélecteur « Enregistrer sous » d'Android pour le fichier de sauvegarde. */
    void startExport(String name, String json) {
        pendingExport = json;
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/json")
                .putExtra(Intent.EXTRA_TITLE, name);
        try { startActivityForResult(i, REQ_EXPORT); }
        catch (Exception e) { toast("Impossible d'ouvrir l'enregistrement de fichier"); }
    }

    void toast(String msg) { Toast.makeText(this, msg, Toast.LENGTH_SHORT).show(); }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_EXPORT) {
            String json = pendingExport;
            pendingExport = null;
            if (res != RESULT_OK || data == null || data.getData() == null || json == null) return;
            try (OutputStream os = getContentResolver().openOutputStream(data.getData(), "wt")) {
                os.write(json.getBytes(StandardCharsets.UTF_8));
                toast("Sauvegarde enregistrée");
            } catch (Exception e) {
                toast("La sauvegarde n'a pas pu être enregistrée");
            }
        } else if (req == REQ_IMPORT) {
            ValueCallback<Uri[]> cb = pendingChooser;
            pendingChooser = null;
            if (cb == null) return;
            Uri u = (res == RESULT_OK && data != null) ? data.getData() : null;
            cb.onReceiveValue(u != null ? new Uri[]{u} : null);
        }
    }

    /** Lit un fichier choisi (utilisé par les tests et en secours). */
    static String readAll(InputStream in) throws Exception {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
        return new String(bo.toByteArray(), StandardCharsets.UTF_8);
    }

    /** Les liens externes s'ouvrent dans le navigateur. */
    static class Client extends WebViewClient {
        private final Activity act;
        Client(Activity a) { act = a; }
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if ("file".equals(u.getScheme()) || HOST.equals(u.getHost())) return false;
            try { act.startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
            return true;
        }
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            WebResourceResponse res = serveAsset(act, r.getUrl());
            return res != null ? res : super.shouldInterceptRequest(v, r);
        }
    }

    /** Sélecteur de fichier pour « Importer un fichier ». */
    static class Chrome extends WebChromeClient {
        private final MainActivity act;
        Chrome(MainActivity a) { act = a; }
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
            if (act.pendingChooser != null) act.pendingChooser.onReceiveValue(null);
            act.pendingChooser = cb;
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            try { act.startActivityForResult(i, REQ_IMPORT); return true; }
            catch (Exception e) { act.pendingChooser = null; return false; }
        }
    }

    /** Appelé par la page. */
    static class Bridge {
        private final MainActivity act;
        private final Context ctx;
        Bridge(MainActivity a) { act = a; ctx = a.getApplicationContext(); }

        /** Avancement du jour, pour le rappel du soir (99 = jour libre ou convalescence). */
        @JavascriptInterface
        public void sync(String date, int done, int streak) {
            SharedPreferences p = ctx.getSharedPreferences(ReminderReceiver.PREFS, Context.MODE_PRIVATE);
            p.edit().putString("date", date).putInt("done", done).putInt("streak", streak).apply();
        }

        /** Heure du rappel ; heure négative = rappel désactivé. */
        @JavascriptInterface
        public void setReminder(int hour, int minute) {
            SharedPreferences p = ctx.getSharedPreferences(ReminderReceiver.PREFS, Context.MODE_PRIVATE);
            if (p.getInt("rh", 20) == hour && p.getInt("rm", 0) == minute && p.getBoolean("scheduled", false)) return;
            p.edit().putInt("rh", hour).putInt("rm", minute).putBoolean("scheduled", true).apply();
            ReminderReceiver.schedule(ctx);
        }

        /** Page de migration : reçoit la progression stockée par l'ancienne version. */
        @JavascriptInterface
        public void legacy(String state, String onboarded, String lastExport) {
            SharedPreferences p = ctx.getSharedPreferences(ReminderReceiver.PREFS, Context.MODE_PRIVATE);
            SharedPreferences.Editor e = p.edit();
            if (state != null && !state.isEmpty()) e.putString("legacy_state", state);
            if (onboarded != null && !onboarded.isEmpty()) e.putString("legacy_onb", onboarded);
            if (lastExport != null && !lastExport.isEmpty()) e.putString("legacy_exp", lastExport);
            e.apply();
            act.runOnUiThread(new Finish(act));
        }

        /** La nouvelle page récupère (une fois) la progression de l'ancienne version. */
        @JavascriptInterface
        public String takeLegacy() {
            SharedPreferences p = ctx.getSharedPreferences(ReminderReceiver.PREFS, Context.MODE_PRIVATE);
            String st = p.getString("legacy_state", null);
            if (st == null) return "";
            String onb = p.getString("legacy_onb", ""), exp = p.getString("legacy_exp", "");
            p.edit().remove("legacy_state").remove("legacy_onb").remove("legacy_exp").apply();
            return "{\"state\":" + org.json.JSONObject.quote(st) + ",\"onb\":" + org.json.JSONObject.quote(onb) + ",\"exp\":" + org.json.JSONObject.quote(exp) + "}";
        }

        /** Exporte la sauvegarde dans un fichier choisi par l'utilisateur. */
        @JavascriptInterface
        public void exportBackup(final String name, final String json) {
            act.runOnUiThread(new Exporter(act, name, json));
        }
    }

    static class Exporter implements Runnable {
        private final MainActivity act; private final String name, json;
        Exporter(MainActivity a, String n, String j) { act = a; name = n; json = j; }
        @Override public void run() { act.startExport(name, json); }
    }
}
