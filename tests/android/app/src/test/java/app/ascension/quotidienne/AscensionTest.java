package app.ascension.quotidienne;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Application;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.webkit.WebView;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowAlarmManager;
import org.robolectric.shadows.ShadowWebView;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34)
public class AscensionTest {
    private Application app;
    private String today;

    @Before public void setUp() {
        app = RuntimeEnvironment.getApplication();
        today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        prefs().edit().clear().commit();
    }
    private SharedPreferences prefs() { return app.getSharedPreferences(ReminderReceiver.PREFS, Context.MODE_PRIVATE); }
    private NotificationManager nm() { return (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE); }
    private void fireReminder() { new ReminderReceiver().onReceive(app, new Intent(app, ReminderReceiver.class).setAction(ReminderReceiver.ACTION)); }
    private String lastText() {
        Notification n = shadowOf(nm()).getAllNotifications().get(0);
        return n.extras.getCharSequence(Notification.EXTRA_TEXT).toString();
    }

    private MainActivity launch() {
        ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup();
        return c.get();
    }
    private WebView webOf(MainActivity a) {
        return (WebView) ((android.view.ViewGroup) a.findViewById(android.R.id.content)).getChildAt(0);
    }

    @Test public void lancement_charge_la_page_embarquee() {
        prefs().edit().putBoolean("migrated", true).commit();
        MainActivity a = launch();
        WebView w = webOf(a);
        assertNotNull("WebView affichée", w);
        ShadowWebView sw = shadowOf(w);
        assertEquals("https://appassets.androidplatform.net/index.html", sw.getLastLoadedUrl());
        assertTrue("JavaScript activé", w.getSettings().getJavaScriptEnabled());
        assertTrue("stockage local activé (sauvegarde)", w.getSettings().getDomStorageEnabled());
        assertNotNull("pont Android exposé à la page", sw.getJavascriptInterface("AscensionAndroid"));
    }

    @Test public void page_embarquee_presente_dans_l_apk() throws Exception {
        java.io.InputStream in = app.getAssets().open("index.html");
        String html = new String(in.readAllBytes(), "UTF-8");
        assertTrue(html.contains("Quêtes du jour"));
        assertTrue(html.contains("AscensionAndroid.sync"));
    }

    @Test public void demande_la_permission_de_notification() {
        MainActivity a = launch();
        String[] asked = shadowOf(a).getLastRequestedPermission().requestedPermissions;
        assertArrayEquals(new String[]{Manifest.permission.POST_NOTIFICATIONS}, asked);
    }

    @Test public void rappel_programme_a_20h_au_lancement() {
        launch();
        ShadowAlarmManager.ScheduledAlarm al = shadowOf((AlarmManager) app.getSystemService(Context.ALARM_SERVICE)).peekNextScheduledAlarm();
        assertNotNull("une alarme est programmée", al);
        Calendar c = Calendar.getInstance(); c.setTimeInMillis(al.getTriggerAtMs());
        assertEquals(20, c.get(Calendar.HOUR_OF_DAY));
        assertEquals(0, c.get(Calendar.MINUTE));
        assertTrue("dans le futur", al.getTriggerAtMs() > System.currentTimeMillis());
        assertEquals("répétée chaque jour", AlarmManager.INTERVAL_DAY, al.getIntervalMs());
    }

    @Test public void rappel_reprogramme_au_redemarrage() {
        new ReminderReceiver().onReceive(app, new Intent(Intent.ACTION_BOOT_COMPLETED));
        assertNotNull(shadowOf((AlarmManager) app.getSystemService(Context.ALARM_SERVICE)).peekNextScheduledAlarm());
    }

    @Test public void pont_enregistre_l_avancement() {
        new MainActivity.Bridge(launch()).sync(today, 2, 5);
        assertEquals(today, prefs().getString("date", ""));
        assertEquals(2, prefs().getInt("done", -1));
        assertEquals(5, prefs().getInt("streak", -1));
    }

    @Test public void notification_si_serie_en_danger() {
        new MainActivity.Bridge(launch()).sync(today, 1, 5);
        fireReminder();
        assertEquals(1, shadowOf(nm()).getAllNotifications().size());
        assertEquals("[ SYSTÈME ]", shadowOf(nm()).getAllNotifications().get(0).extras.getCharSequence(Notification.EXTRA_TITLE).toString());
        assertEquals("Quête quotidienne incomplète : encore 2 quêtes avant minuit pour garder ta série de 5 jours. Sinon, pénalité demain.", lastText());
    }

    @Test public void notification_singulier_et_sans_serie() {
        new MainActivity.Bridge(launch()).sync(today, 2, 0);
        fireReminder();
        assertEquals("Quête quotidienne incomplète : encore 1 quête avant minuit. Sinon, pénalité demain.", lastText());
    }

    @Test public void pas_de_notification_si_3_quetes_faites() {
        new MainActivity.Bridge(launch()).sync(today, 3, 4);
        fireReminder();
        assertEquals(0, shadowOf(nm()).getAllNotifications().size());
    }

    @Test public void avancement_d_hier_compte_pour_zero() {
        new MainActivity.Bridge(launch()).sync("2000-01-01", 6, 1);
        fireReminder();
        assertEquals("Quête quotidienne incomplète : encore 3 quêtes avant minuit pour garder ta série de 1 jour. Sinon, pénalité demain.", lastText());
    }

    @Test public void clic_sur_la_notification_ouvre_l_app() throws Exception {
        new MainActivity.Bridge(launch()).sync(today, 0, 0);
        fireReminder();
        Notification n = shadowOf(nm()).getAllNotifications().get(0);
        Intent i = shadowOf(n.contentIntent).getSavedIntent();
        assertEquals(MainActivity.class.getName(), i.getComponent().getClassName());
    }

    @Test public void canal_de_notification_cree() {
        new MainActivity.Bridge(launch()).sync(today, 0, 0);
        fireReminder();
        assertNotNull(nm().getNotificationChannel(ReminderReceiver.CHANNEL));
    }

    @Test public void lien_externe_ouvert_dans_le_navigateur() {
        MainActivity a = launch();
        WebView w = webOf(a);
        MainActivity.Client client = new MainActivity.Client(a);
        android.webkit.WebResourceRequest req = new android.webkit.WebResourceRequest() {
            public Uri getUrl() { return Uri.parse("https://example.com"); }
            public boolean isForMainFrame() { return true; } public boolean isRedirect() { return false; }
            public boolean hasGesture() { return true; } public String getMethod() { return "GET"; }
            public java.util.Map<String,String> getRequestHeaders() { return new java.util.HashMap<>(); }
        };
        assertTrue(client.shouldOverrideUrlLoading(w, req));
        Intent started = shadowOf(a).getNextStartedActivity();
        assertEquals(Intent.ACTION_VIEW, started.getAction());
        assertEquals("https://example.com", started.getDataString());
    }

    @Test public void retour_ferme_l_app_sur_la_page_principale() {
        MainActivity a = launch();
        a.onBackPressed();
        assertTrue(a.isFinishing());
    }

    @Test public void rotation_conserve_l_activite() {
        ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup();
        android.os.Bundle b = new android.os.Bundle();
        c.saveInstanceState(b).pause().stop().destroy();
        MainActivity a2 = Robolectric.buildActivity(MainActivity.class).setup(b).get();
        assertNotNull(webOf(a2));
    }

    @Test public void rappel_heure_reglable() {
        MainActivity a = launch();
        new MainActivity.Bridge(a).setReminder(21, 30);
        ShadowAlarmManager.ScheduledAlarm al = shadowOf((AlarmManager) app.getSystemService(Context.ALARM_SERVICE)).peekNextScheduledAlarm();
        Calendar c = Calendar.getInstance(); c.setTimeInMillis(al.getTriggerAtMs());
        assertEquals(21, c.get(Calendar.HOUR_OF_DAY));
        assertEquals(30, c.get(Calendar.MINUTE));
    }

    @Test public void rappel_desactivable() {
        MainActivity a = launch();
        new MainActivity.Bridge(a).setReminder(-1, 0);
        assertNull(shadowOf((AlarmManager) app.getSystemService(Context.ALARM_SERVICE)).peekNextScheduledAlarm());
    }

    @Test public void export_ouvre_enregistrer_sous_et_ecrit_le_fichier() throws Exception {
        MainActivity a = launch();
        a.startExport("ascension-sauvegarde.json", "{\"app\":\"ascension\"}");
        Intent i = shadowOf(a).getNextStartedActivityForResult().intent;
        assertEquals(Intent.ACTION_CREATE_DOCUMENT, i.getAction());
        assertEquals("ascension-sauvegarde.json", i.getStringExtra(Intent.EXTRA_TITLE));
        java.io.File out = new java.io.File(app.getCacheDir(), "export.json");
        Uri u = Uri.fromFile(out);
        shadowOf(a).receiveResult(i, android.app.Activity.RESULT_OK, new Intent().setData(u));
        assertEquals("{\"app\":\"ascension\"}", MainActivity.readAll(new java.io.FileInputStream(out)));
    }

    @Test public void importer_ouvre_le_selecteur_de_fichier() {
        MainActivity a = launch();
        final Uri[][] got = new Uri[1][];
        boolean shown = new MainActivity.Chrome(a).onShowFileChooser(webOf(a), v -> got[0] = v, null);
        assertTrue(shown);
        Intent i = shadowOf(a).getNextStartedActivityForResult().intent;
        assertEquals(Intent.ACTION_GET_CONTENT, i.getAction());
        Uri u = Uri.parse("content://test/sauvegarde.json");
        shadowOf(a).receiveResult(i, android.app.Activity.RESULT_OK, new Intent().setData(u));
        assertEquals(u, got[0][0]);
    }

    @Test public void premiere_ouverture_recupere_l_ancienne_progression() {
        MainActivity a = launch();
        assertEquals(MainActivity.MIGRATE_URL, shadowOf(webOf(a)).getLastLoadedUrl());
        new MainActivity.Bridge(a).legacy("{\"v\":1,\"updatedAt\":5}", "1", "2026-12-01");
        shadowOf(android.os.Looper.getMainLooper()).idle();
        assertEquals(MainActivity.APP_URL, shadowOf(webOf(a)).getLastLoadedUrl());
        assertTrue(prefs().getBoolean("migrated", false));
        String got = new MainActivity.Bridge(a).takeLegacy();
        assertTrue(got.contains("updatedAt") && got.contains("\"onb\":\"1\"") && got.contains("2026-12-01"));
        assertEquals("donnée transmise une seule fois", "", new MainActivity.Bridge(a).takeLegacy());
    }

    @Test public void migration_secours_si_la_page_ne_repond_pas() {
        MainActivity a = launch();
        shadowOf(android.os.Looper.getMainLooper()).idleFor(java.time.Duration.ofSeconds(5));
        assertEquals(MainActivity.APP_URL, shadowOf(webOf(a)).getLastLoadedUrl());
        assertTrue(prefs().getBoolean("migrated", false));
    }

    @Test public void ouvertures_suivantes_directement_sur_l_app() {
        prefs().edit().putBoolean("migrated", true).commit();
        MainActivity a = launch();
        assertEquals(MainActivity.APP_URL, shadowOf(webOf(a)).getLastLoadedUrl());
    }

    @Test public void adresse_locale_sert_les_fichiers_de_l_app() throws Exception {
        android.webkit.WebResourceResponse r = MainActivity.serveAsset(app, Uri.parse("https://appassets.androidplatform.net/index.html"));
        assertEquals(200, r.getStatusCode());
        assertEquals("text/html", r.getMimeType());
        assertTrue(MainActivity.readAll(r.getData()).contains("Quêtes du jour"));
        android.webkit.WebResourceResponse f = MainActivity.serveAsset(app, Uri.parse("https://appassets.androidplatform.net/fonts/inter-latin-400-normal.woff2"));
        assertEquals("font/woff2", f.getMimeType());
        assertEquals(404, MainActivity.serveAsset(app, Uri.parse("https://appassets.androidplatform.net/absent.js")).getStatusCode());
        assertEquals(403, MainActivity.serveAsset(app, Uri.parse("https://appassets.androidplatform.net/../secret")).getStatusCode());
        assertNull("autres sites : pas interceptés", MainActivity.serveAsset(app, Uri.parse("https://example.com/index.html")));
    }

    @Test public void icone_adaptative_presente() {
        int id = app.getResources().getIdentifier("ic_launcher_foreground", "mipmap", app.getPackageName());
        assertTrue("calque de premier plan de l'icône", id != 0);
        assertTrue(app.getResources().getIdentifier("ic_launcher_mono", "mipmap", app.getPackageName()) != 0);
    }

    @Test public void polices_embarquees() throws Exception {
        assertNotNull(app.getAssets().open("fonts/inter-latin-400-normal.woff2"));
        assertNotNull(app.getAssets().open("fonts/chakra-petch-latin-700-normal.woff2"));
    }
}
