package app.kelime;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

/**
 * "Oyuncu bul" lobby, app in the background: Android pauses apps that aren't on screen, and a
 * paused lobby page stops checking in, so the player would drop out of the lobby. While the player
 * waits in a lobby and leaves the app, this short foreground service (Android's "short service":
 * at most about 3 minutes, no special Play Console declaration) keeps the app running, with a quiet
 * "Searching for players…" notification. The page keeps checking in; when the game starts it calls
 * matchFound() and a "Match found!" notification opens the game. When the 3 minutes run out, a
 * notification says the search stopped.
 *
 * The page sets the texts (in the player's language) through AppBridge.matchWaiting; nothing here
 * talks to the server.
 */
public class MatchWait extends Service {

    static final String CHANNEL_WAIT = "match_wait";
    static final String CHANNEL_ALERT = "match_alert";
    private static final int ID_WAIT = 31;
    private static final int ID_ALERT = 32;
    private static final long LIMIT_MS = 3 * 60 * 1000L; // the same as Android's own limit (14+)
    private static final String PREFS = "kelime_match";

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable timeUp = this::timeUp;

    // ── Channels (KelimeApplication) ─────────────────────────────────────────────────────

    static void createChannels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        NotificationChannel wait = new NotificationChannel(CHANNEL_WAIT, c.getString(R.string.channel_match_wait), NotificationManager.IMPORTANCE_LOW);
        wait.setShowBadge(false);
        nm.createNotificationChannel(wait);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL_ALERT, c.getString(R.string.channel_match_alert), NotificationManager.IMPORTANCE_HIGH));
    }

    // ── The lobby's state, set by the page ───────────────────────────────────────────────

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** The page is (or isn't any more) waiting in a lobby; texts for the notifications. */
    static void setWaiting(Context c, boolean waiting, String title, String text, String stopTitle, String stopText, String path) {
        SharedPreferences.Editor e = prefs(c).edit().putBoolean("waiting", waiting);
        if (waiting) {
            e.putString("title", title).putString("text", text).putString("stopTitle", stopTitle)
                    .putString("stopText", stopText).putString("path", path);
        }
        e.apply();
    }

    static boolean waiting(Context c) {
        return prefs(c).getBoolean("waiting", false);
    }

    // ── Start / stop (MainActivity) ──────────────────────────────────────────────────────

    /** The player left the app while waiting in a lobby (called while the app is still on screen). */
    static void start(Context c) {
        if (!waiting(c)) return;
        try {
            Intent i = new Intent(c, MatchWait.class);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
            else c.startService(i);
            starting = true;
        } catch (RuntimeException e) {
            // Android didn't allow it (e.g. already in the background): the lobby works as before
        }
    }

    /**
     * Started but not yet in the foreground: Android crashes the app if such a service is stopped
     * before it called startForeground() ("did not then call Service.startForeground()"). Happens
     * when the player leaves and comes back at once, e.g. a permission question at app start.
     */
    private static volatile boolean starting;
    private static final String ACTION_STOP = "app.kelime.STOP_WAIT";

    static void stop(Context c) {
        if (starting) {
            // let it go to the foreground first, then it stops itself
            try {
                c.startService(new Intent(c, MatchWait.class).setAction(ACTION_STOP));
                return;
            } catch (RuntimeException e) {
                // not allowed now: stop it directly
            }
        }
        c.stopService(new Intent(c, MatchWait.class));
    }

    /** The game started while the app was in the background: "Match found!", tap opens it. */
    static void found(Context c, String title, String text, String path) {
        stop(c);
        notify(c, title, text, path);
    }

    // ── The service ──────────────────────────────────────────────────────────────────────

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        SharedPreferences p = prefs(this);
        Notification n = builder(this, CHANNEL_WAIT)
                .setContentTitle(p.getString("title", getString(R.string.match_wait_title)))
                .setContentText(p.getString("text", ""))
                .setContentIntent(openPage(this, p.getString("path", null)))
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .build();
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(ID_WAIT, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE);
            else startForeground(ID_WAIT, n);
        } catch (RuntimeException e) {
            starting = false;
            stopSelf();
            return START_NOT_STICKY;
        }
        starting = false;
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            // the player came back before the service was up: done
            stopSelf();
            return START_NOT_STICKY;
        }
        handler.removeCallbacks(timeUp);
        handler.postDelayed(timeUp, LIMIT_MS); // Android 14+ also calls onTimeout at its own limit
        return START_NOT_STICKY;
    }

    /** Android 14+: the short service's time is up (it must stop now). */
    @Override
    public void onTimeout(int startId) {
        timeUp();
    }

    private void timeUp() {
        handler.removeCallbacks(timeUp);
        SharedPreferences p = prefs(this);
        if (waiting(this)) {
            notify(this, p.getString("stopTitle", getString(R.string.match_stop_title)), p.getString("stopText", ""), p.getString("path", null));
        }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(timeUp);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    // ── Helpers ──────────────────────────────────────────────────────────────────────────

    private static Notification.Builder builder(Context c, String channel) {
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, channel) : new Notification.Builder(c);
        return b.setSmallIcon(R.drawable.ic_notification).setColor(c.getColor(R.color.accent));
    }

    /** Opens the app on a page of the game (only a path like /room/ABC123). */
    private static PendingIntent openPage(Context c, String path) {
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (path != null && path.startsWith("/") && !path.startsWith("//")) open.putExtra("url", path);
        return PendingIntent.getActivity(c, 3, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void notify(Context c, String title, String text, String path) {
        if (!Reminders.permitted(c)) return;
        Notification.Builder b = builder(c, CHANNEL_ALERT)
                .setContentTitle(title)
                .setContentText(text)
                .setAutoCancel(true)
                .setContentIntent(openPage(c, path));
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.notify(ID_ALERT, b.build());
    }
}
