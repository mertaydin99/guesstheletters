# The website calls these methods through window.KelimeApp; keep them when the app is shrunk.
-keepattributes JavascriptInterface
-keepclassmembers class app.kelime.AppBridge {
    @android.webkit.JavascriptInterface <methods>;
}

# Started by Android through the manifest.
-keep class app.kelime.ReminderReceiver { *; }
-keep class app.kelime.KelimeApplication { *; }
-keep class app.kelime.MatchWait { *; }
