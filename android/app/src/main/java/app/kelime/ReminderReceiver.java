package app.kelime;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * The reminders' alarms (12:00 and 18:00), and setting them again after the phone restarts, the app is
 * updated, or the phone's time zone or clock changes.
 */
public class ReminderReceiver extends BroadcastReceiver {

    static final String ACTION_REMIND = "app.kelime.REMIND";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (ACTION_REMIND.equals(intent.getAction())) Reminders.remind(context);
        else Reminders.schedule(context); // BOOT_COMPLETED, MY_PACKAGE_REPLACED, TIMEZONE_CHANGED, TIME_SET
    }
}
