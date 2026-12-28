import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// La firma nunca va en el repositorio: se lee de un archivo externo.
val firma = Properties().apply {
    val ruta = System.getenv("LECTOR_FIRMA") ?: rootProject.file("firma.properties").path
    file(ruta).takeIf { it.exists() }?.inputStream()?.use { load(it) }
}

android {
    namespace = "app.lectorlive"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.lectorlive"
        minSdk = 26
        targetSdk = 35
        versionCode = 12
        versionName = "0.5.7"
        // Ambos valores son públicos por diseño; el acceso lo controlan RLS y la función "pase".
        buildConfigField("String", "WEB", "\"https://doxeombl-live.pages.dev\"")
        buildConfigField("String", "SUPABASE_URL", "\"https://mqkhkywzedvcnlgbdlou.supabase.co\"")
        buildConfigField("String", "SUPABASE_CLAVE", "\"sb_publishable_EUSPt0afwEqjRt9WzwdfGA_H-Dw4u5w\"")
    }

    // Huella del certificado con que se firma la app. Es pública: va dentro de cualquier APK firmada.
    defaultConfig.buildConfigField("String", "FIRMA", "\"\"")

    // Cada descarga lleva el motor de un solo procesador, así pesa menos. Con -Pantiguos sale la de
    // teléfonos de 32 bits. Las demás bibliotecas del motor no se usan.
    defaultConfig.ndk.abiFilters += if (project.hasProperty("antiguos")) "armeabi-v7a" else "arm64-v8a"
    packaging.jniLibs {
        useLegacyPackaging = true // comprimidas: la descarga pesa bastante menos
        excludes += listOf("**/libsherpa-onnx-c-api.so", "**/libsherpa-onnx-cxx-api.so")
    }

    signingConfigs {
        if (firma.isNotEmpty()) create("propia") {
            storeFile = file(firma.getProperty("archivo"))
            storePassword = firma.getProperty("clave")
            keyAlias = firma.getProperty("alias")
            keyPassword = firma.getProperty("clave")
        }
    }

    buildTypes {
        debug { ndk.abiFilters += "x86_64" } // emulador
        release {
            buildConfigField("String", "FIRMA", "\"ae5d58b2be998d7c13923bd78544a0916793128344032628b3df1391238f93ae\"")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("propia")
        }
    }

    buildFeatures { compose = true; buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    testOptions.unitTests.isIncludeAndroidResources = true
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2025.04.01"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.webkit:webkit:1.13.0")
    implementation("com.google.mlkit:language-id:17.0.6")
    implementation("com.google.mlkit:translate:17.0.3")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")

    implementation(files("libs/sherpa-onnx-1.13.2.aar")) // herramientas/preparar-voces.py

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.14.1")
    testImplementation("com.squareup.okhttp3:mockwebserver:4.12.0")
    testImplementation(platform("androidx.compose:compose-bom:2025.04.01"))
    testImplementation("androidx.compose.ui:ui-test-junit4")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
}

// Los juegos y los marcos son los mismos de la página web: se copian dentro de la app al compilar.
val copiarJuegos = tasks.register<Sync>("copiarJuegos") {
    from(rootProject.file("web")) { include("juegos/**", "marcos/**") }
    into(layout.buildDirectory.dir("juegos"))
}
android.sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("juegos"))
tasks.named("preBuild") { dependsOn(copiarJuegos) }
