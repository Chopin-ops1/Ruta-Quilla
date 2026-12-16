# Reglas ProGuard / R8 para RutaQuilla + Capacitor + Google Sign-In
-keepattributes *Annotation*,JavascriptInterface,Signature,InnerClasses,EnclosingMethod

-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

-keep @com.getcapacitor.annotation.CapacitorPlugin public class * {
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
    @com.getcapacitor.annotation.Permission <methods>;
    @com.getcapacitor.PluginMethod public <methods>;
}

-keep public class * extends com.getcapacitor.Plugin { *; }
-keep public class com.getcapacitor.** { *; }
-keep public class me.rutaquilla.app.** { *; }
-keep class com.google.android.gms.** { *; }
-dontwarn com.google.android.gms.**
-keep public class * extends org.apache.cordova.* {
    public <methods>;
    public <fields>;
}
