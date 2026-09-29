plugins {
    id("com.android.application")
}

android {
    namespace = "app.kelime"
    compileSdk = 36

    defaultConfig {
        // ⚠ Your app's unique id on Google Play. Change it once, before the first upload
        //   It can never change after the first upload.
        applicationId = "com.guessletters.app"
        minSdk = 24
        targetSdk = 36
        // Raise both for every new upload to Google Play.
        versionCode = 2
        versionName = "1.1.0"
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

