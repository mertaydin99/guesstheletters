package app.kelime;

import android.app.Application;

/** Creates the reminder's notification channel once (Android 8+). */
public class KelimeApplication extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        Reminders.createChannel(this);
    }
}
