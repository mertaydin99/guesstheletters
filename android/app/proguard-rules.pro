# The website calls these methods through window.KelimeApp; keep them when the app is shrunk.
-keepattributes JavascriptInterface
-keepclassmembers class app.kelime.AppBridge {
    @android.webkit.JavascriptInterface <methods>;
}

# Started by Android through the manifest.
-keep class app.kelime.ReminderReceiver { *; }
-keep class app.kelime.KelimeApplication { *; }
-keep class app.kelime.MatchWait { *; }

# Ads and Google Play purchases (the libraries bring their own rules; these keep our classes readable in crash reports).
-keep class app.kelime.Ads { *; }
-keep class app.kelime.Billing { *; }

# "Google ile devam et" (Credential Manager finds its Google Play services provider by name).
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** {
  *;
}

# WorkManager (used inside Google's ads / consent libraries) starts with the app and creates its
# database by reflection. The stricter R8 of AGP 9 removed those constructors → crash at every launch
# ("Failed to create an instance of androidx.work.impl.WorkDatabase"). Keep them.
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
-keep class * extends androidx.work.ListenableWorker {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}
-keep class * extends androidx.work.InputMerger { public <init>(); }
-keep class androidx.work.impl.background.systemalarm.** { *; }
-keep class androidx.work.impl.background.systemjob.** { *; }
-keep class androidx.work.impl.foreground.** { *; }
