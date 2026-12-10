# NASVEN Jyotish — R8/ProGuard rules
# Keeps reflection-referenced classes intact while R8 shrinks + obfuscates.

# Flutter engine + framework (obfuscation handled by --obfuscate at build time
# when needed; these rules prevent R8 from stripping Dart-bridge JNI).
-keep class io.flutter.** { *; }
-keep class io.flutter.plugin.** { *; }
-keep class io.flutter.embedding.** { *; }

# Standard Flutter kept classes (from flutter getDefaultProguardFile).
-keep class io.flutter.view.** { *; }
-keep class io.flutter.util.** { *; }
-dontwarn io.flutter.embedding.**

# dart:json / dio — preserves fields accessed by name in JSON serialization.
-keep class dio.** { *; }
-keepattributes Signature
-keepattributes *Annotation*
-keepattributes RuntimeVisibleAnnotations
-keepattributes RuntimeVisibleParameterAnnotations
-keepclassmembers class * {
    @com.google.gson.annotations.SerializedName <fields>;
}

# Riverpod — uses dart:mirrors-free reflection via runtime types.
-keep class flutter_riverpod.** { *; }
-keep class riverpod.** { *; }

# flutter_secure_storage (MethodChannel plugin).
-keep class com.it_nomads.fluttersecurestorage.** { *; }

# url_launcher.
-keep class io.flutter.plugins.urllauncher.** { *; }

# flutter_svg.
-keep class com.dio.dart_svg_renderer.** { *; }
-keep class dev.flutter.flutter_svg.** { *; }

# shared_preferences.
-keep class io.flutter.plugins.sharedpreferences.** { *; }

# Prevent R8 from printing warnings about missing java.util classes
# referenced by the Flutter embedding (they exist at runtime).
-dontwarn java.lang.invoke.StringConcatFactory
