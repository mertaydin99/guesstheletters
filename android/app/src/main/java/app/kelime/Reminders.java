package app.kelime;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import java.util.Calendar;

/**
 * The daily reminders, made entirely on the phone: two alarms a day, at 12:00 and 18:00 in the phone's
 * own time zone (they follow the phone when it changes zone), each showing a notification unless the
 * game was opened in the hour before. No server, no Google service, nothing leaves the phone; the
 * settings live only in this app's private storage (SharedPreferences).
 *
 * Status for the website (AppBridge.reminderStatus):
 *   on      reminder on and notifications allowed
 *   off     reminder off (or not allowed yet, the app can still ask)
 *   denied  notifications blocked for the app: only the phone's settings can allow them
 */
final class Reminders {

    static final String PERMISSION = "android.permission.POST_NOTIFICATIONS";
    static final String CHANNEL = "daily";
    private static final String PREFS = "kelime_reminder";
    /** Reminder times, hour and minute, in the phone's local time. */
    static final int[][] TIMES = {{12, 0}, {18, 0}};
    private static final int REQUEST_ALARM = 1; // + index in TIMES
    private static final int NOTIFICATION_ID = 19;
    private static final long RECENT_PLAY_MS = 60 * 60 * 1000L; // opened within the hour: no reminder
    static final String EXTRA_SLOT = "slot";

    private Reminders() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static boolean enabled(Context c) {
        return prefs(c).getBoolean("enabled", false);
    }

    private static String hhmm(int[] t) {
        return String.format(java.util.Locale.ROOT, "%02d:%02d", t[0], t[1]);
    }

    /**
     * Settings as JSON for the page: {"enabled":true,"hour":12,"minute":0,"times":["12:00","18:00"]}.
     * hour/minute stay for pages written for the older one-reminder app.
     */
    static String settingsJson(Context c) {
        StringBuilder times = new StringBuilder();
        for (int[] t : TIMES) times.append(times.length() == 0 ? "" : ",").append('"').append(hhmm(t)).append('"');
        return "{\"enabled\":" + enabled(c) + ",\"hour\":" + TIMES[0][0] + ",\"minute\":" + TIMES[0][1]
                + ",\"times\":[" + times + "]}";
    }

    /**
     * Save the settings (and the texts, in the language the player uses), then (re)schedule. The times
     * are fixed (TIMES); hour and minute are accepted for older pages and ignored.
     */
    static void save(Context c, boolean enabled, int hour, int minute, String title, String body) {
        SharedPreferences.Editor e = prefs(c).edit().putBoolean("enabled", enabled);
        if (title != null && !title.trim().isEmpty()) e.putString("title", title.trim());
        if (body != null && !body.trim().isEmpty()) e.putString("body", body.trim());
        e.apply();
        schedule(c);
    }

    static boolean permitted(Context c) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(PERMISSION) != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        return nm == null || nm.areNotificationsEnabled();
    }

    static boolean asked(Context c) {
        return prefs(c).getBoolean("asked", false);
    }

    static void markAsked(Context c) {
        prefs(c).edit().putBoolean("asked", true).apply();
    }

    static String status(MainActivity a) {
        if (permitted(a)) return enabled(a) ? "on" : "off";
        if (Build.VERSION.SDK_INT >= 33 && (!asked(a) || a.shouldShowRequestPermissionRationale(PERMISSION))) return "off";
        return "denied";
    }

    /** The game was opened now: a reminder due within the next hour is skipped. */
    static void markPlayedToday(Context c) {
        prefs(c).edit().putLong("opened_at", System.currentTimeMillis()).apply();
    }

    private static boolean playedRecently(Context c) {
        return System.currentTimeMillis() - prefs(c).getLong("opened_at", 0L) < RECENT_PLAY_MS;
    }

    static void createChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) {
            nm.createNotificationChannel(new NotificationChannel(
                    CHANNEL, c.getString(R.string.channel_daily), NotificationManager.IMPORTANCE_DEFAULT));
        }
    }

    private static PendingIntent alarmIntent(Context c, int slot) {
        Intent i = new Intent(c, ReminderReceiver.class)
                .setAction(ReminderReceiver.ACTION_REMIND)
                .putExtra(EXTRA_SLOT, slot);
        return PendingIntent.getBroadcast(c, REQUEST_ALARM + slot, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /**
     * Set the alarms for the next 12:00 and 18:00 (or cancel them). Inexact alarms: Android may deliver
     * them a few minutes late to save battery, and the app needs no special "exact alarm" permission.
     * Calendar uses the phone's current time zone, and the alarms are set again whenever the app opens,
     * the phone restarts or its time zone changes (ReminderReceiver).
     */
    static void schedule(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        for (int slot = 0; slot < TIMES.length; slot++) {
            PendingIntent pi = alarmIntent(c, slot);
            am.cancel(pi);
            if (!enabled(c)) continue;
            Calendar next = Calendar.getInstance();
            next.set(Calendar.HOUR_OF_DAY, TIMES[slot][0]);
            next.set(Calendar.MINUTE, TIMES[slot][1]);
            next.set(Calendar.SECOND, 0);
            next.set(Calendar.MILLISECOND, 0);
            if (next.getTimeInMillis() <= System.currentTimeMillis() + 60_000) next.add(Calendar.DAY_OF_YEAR, 1);
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), pi);
        }
    }

    /** An alarm went off: show the reminder (unless the game was just played), then set the next ones. */
    static void remind(Context c) {
        if (enabled(c) && permitted(c) && !playedRecently(c)) {
            Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent tap = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
            b.setSmallIcon(R.drawable.ic_notification)
                    .setColor(c.getColor(R.color.accent))
                    .setContentTitle(prefs(c).getString("title", c.getString(R.string.reminder_title)))
                    .setContentText(prefs(c).getString("body", c.getString(R.string.reminder_body)))
                    .setAutoCancel(true)
                    .setContentIntent(tap);
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm != null) nm.notify(NOTIFICATION_ID, b.build());
        }
        schedule(c);
    }
}
