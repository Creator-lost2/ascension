package app.ascension.quotidienne;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/** Rappel quotidien (20 h par défaut, réglable) si moins de 3 quêtes sont faites un jour de quêtes. */
public class ReminderReceiver extends BroadcastReceiver {
    static final String PREFS = "ascension";
    static final String ACTION = "app.ascension.quotidienne.REMIND";
    static final String CHANNEL = "rappels";

    static void schedule(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        Intent i = new Intent(ctx, ReminderReceiver.class).setAction(ACTION);
        PendingIntent pi = PendingIntent.getBroadcast(ctx, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int h = p.getInt("rh", 20), m = p.getInt("rm", 0);
        am.cancel(pi);
        if (h < 0) return; // rappel désactivé dans les réglages
        Calendar c = Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY, h);
        c.set(Calendar.MINUTE, m);
        c.set(Calendar.SECOND, 0);
        if (c.getTimeInMillis() <= System.currentTimeMillis()) c.add(Calendar.DAY_OF_YEAR, 1);
        am.setInexactRepeating(AlarmManager.RTC_WAKEUP, c.getTimeInMillis(), AlarmManager.INTERVAL_DAY, pi);
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) { schedule(ctx); return; }
        if (!ACTION.equals(intent.getAction())) return;
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        int done = today.equals(p.getString("date", "")) ? p.getInt("done", 0) : 0;
        int streak = p.getInt("streak", 0);
        if (done >= 3) return;
        int left = 3 - done;
        String q = left > 1 ? "quêtes" : "quête";
        String body = "Quête quotidienne incomplète : encore " + left + " " + q + " avant minuit"
                + (streak > 0 ? " pour garder ta série de " + streak + " jour" + (streak > 1 ? "s" : "") : "")
                + ". Sinon, pénalité demain.";
        notify(ctx, body);
    }

    static void notify(Context ctx, String body) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Messages du Système", NotificationManager.IMPORTANCE_DEFAULT));
        }
        PendingIntent open = PendingIntent.getActivity(ctx, 1, new Intent(ctx, MainActivity.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(ctx, CHANNEL) : new Notification.Builder(ctx);
        b.setSmallIcon(android.R.drawable.star_on)
         .setContentTitle("[ SYSTÈME ]")
         .setContentText(body)
         .setStyle(new Notification.BigTextStyle().bigText(body))
         .setContentIntent(open)
         .setAutoCancel(true);
        try { nm.notify(1, b.build()); } catch (SecurityException ignored) {}
    }
}
