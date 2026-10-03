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
        versionCode = 8
        versionName = "1.5.0"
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
    implementation("com.google.android.gms:play-services-ads:25.4.0")
    implementation("com.google.android.ump:user-messaging-platform:4.0.0")
    implementation("com.android.billingclient:billing:8.3.0")
}
