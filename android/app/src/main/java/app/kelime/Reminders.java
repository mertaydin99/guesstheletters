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
 * The daily reminder, made entirely on the phone: an alarm at the chosen time shows a notification
 * unless the game was already opened that day. No server, no Google service, nothing leaves the
 * phone; the settings live only in this app's private storage (SharedPreferences).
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
    private static final int REQUEST_ALARM = 1;
    private static final int NOTIFICATION_ID = 19;

    private Reminders() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static boolean enabled(Context c) {
        return prefs(c).getBoolean("enabled", false);
    }

    static int hour(Context c) {
        return prefs(c).getInt("hour", 19);
    }

    static int minute(Context c) {
        return prefs(c).getInt("minute", 0);
    }

    /** Settings as JSON for the page: {"enabled":true,"hour":19,"minute":0}. */
    static String settingsJson(Context c) {
        return "{\"enabled\":" + enabled(c) + ",\"hour\":" + hour(c) + ",\"minute\":" + minute(c) + "}";
    }

    /** Save the settings (and the texts, in the language the player uses), then (re)schedule. */
    static void save(Context c, boolean enabled, int hour, int minute, String title, String body) {
        SharedPreferences.Editor e = prefs(c).edit()
                .putBoolean("enabled", enabled)
                .putInt("hour", Math.max(0, Math.min(23, hour)))
                .putInt("minute", Math.max(0, Math.min(59, minute)));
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

    /** The game was opened today: no reminder needed today. */
    static void markPlayedToday(Context c) {
        prefs(c).edit().putString("opened", today()).apply();
    }

    private static String today() {
        Calendar cal = Calendar.getInstance();
        return cal.get(Calendar.YEAR) + "-" + cal.get(Calendar.DAY_OF_YEAR);
    }

    static void createChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) {
            nm.createNotificationChannel(new NotificationChannel(
                    CHANNEL, c.getString(R.string.channel_daily), NotificationManager.IMPORTANCE_DEFAULT));
        }
    }

    private static PendingIntent alarmIntent(Context c) {
        Intent i = new Intent(c, ReminderReceiver.class).setAction(ReminderReceiver.ACTION_REMIND);
        return PendingIntent.getBroadcast(c, REQUEST_ALARM, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /**
     * Set the alarm for the next reminder time (or cancel it). An inexact alarm: Android may deliver it a
     * few minutes late to save battery, and the app needs no special "exact alarm" permission.
     */
    static void schedule(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        PendingIntent pi = alarmIntent(c);
        am.cancel(pi);
        if (!enabled(c)) return;
        Calendar next = Calendar.getInstance();
        next.set(Calendar.HOUR_OF_DAY, hour(c));
        next.set(Calendar.MINUTE, minute(c));
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);
        if (next.getTimeInMillis() <= System.currentTimeMillis() + 60_000) next.add(Calendar.DAY_OF_YEAR, 1);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), pi);
    }

    /** The alarm went off: show the reminder (unless the game was opened today), then set tomorrow's. */
    static void remind(Context c) {
        if (enabled(c) && permitted(c) && !today().equals(prefs(c).getString("opened", ""))) {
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
