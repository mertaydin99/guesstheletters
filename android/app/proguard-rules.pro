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
