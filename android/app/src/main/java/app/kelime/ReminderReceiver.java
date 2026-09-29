package app.kelime;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** The daily reminder's alarm, and setting it again after the phone restarts or the app is updated. */
public class ReminderReceiver extends BroadcastReceiver {

    static final String ACTION_REMIND = "app.kelime.REMIND";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (ACTION_REMIND.equals(intent.getAction())) Reminders.remind(context);
        else Reminders.schedule(context); // BOOT_COMPLETED, MY_PACKAGE_REPLACED
    }
}
