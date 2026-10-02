package app.kelime;

import android.app.Application;

/** Creates the notification channels once (Android 8+): daily reminder, match search. */
public class KelimeApplication extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        Reminders.createChannel(this);
        MatchWait.createChannels(this);
    }
}
