plugins {
    id("com.android.application")
}

android {
    namespace = "app.kelime"
    compileSdk = 36

    defaultConfig {
        // ⚠ Your app's unique id on Google Play. Change it once, before the first upload
        //   It can never change after the first upload.
        applicationId = "com.guessletters"
        minSdk = 24
        targetSdk = 36
        // Raise both for every new upload to Google Play.
        versionCode = 11
        versionName = "1.7.1"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    // Ads (rewarded + full-screen), Google's consent message (EU/UK), and "Reklamları kaldır".
    implementation("com.google.android.gms:play-services-ads:25.5.0")
    implementation("com.google.android.ump:user-messaging-platform:4.0.0")
    implementation("com.android.billingclient:billing:9.1.0")
    // "Google ile devam et": Google's account picker on the phone (Credential Manager)
    implementation("androidx.credentials:credentials:1.6.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.6.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.2.1")
}
