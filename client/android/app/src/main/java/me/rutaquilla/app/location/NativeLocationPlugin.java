package me.rutaquilla.app.location;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.location.LocationManager;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Build;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import me.rutaquilla.app.MainActivity;
import me.rutaquilla.app.R;

@CapacitorPlugin(
    name = "NativeLocation",
    permissions = {
        @Permission(
            alias = "location",
            strings = {
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.ACCESS_FINE_LOCATION
            }
        ),
        @Permission(
            alias = "notifications",
            strings = {
                Manifest.permission.POST_NOTIFICATIONS
            }
        )
    }
)
public class NativeLocationPlugin extends Plugin {

    private TextToSpeech tts;
    private boolean ttsReady = false;
    private final List<String> pendingSpeech = new ArrayList<>();
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;

    private boolean isLocationServiceEnabled() {
        LocationManager lm = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) return false;
        return lm.isProviderEnabled(LocationManager.GPS_PROVIDER)
            || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
    }

    private void ensurePluginTts() {
        if (tts != null) return;
        Context ctx = getContext();
        if (ctx == null) return;
        if (audioManager == null) {
            audioManager = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        }
        try {
            tts = new TextToSpeech(ctx.getApplicationContext(), status -> {
                if (status == TextToSpeech.SUCCESS && tts != null) {
                    AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build();
                    tts.setAudioAttributes(attrs);

                    Locale co = new Locale("es", "CO");
                    int res = tts.setLanguage(co);
                    if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                        tts.setLanguage(new Locale("es"));
                    }

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                        try {
                            Voice bestVoice = null;
                            int bestScore = -1;
                            Set<Voice> voices = tts.getVoices();
                            if (voices != null) {
                                for (Voice v : voices) {
                                    Locale vLoc = v.getLocale();
                                    if (vLoc == null || !"es".equalsIgnoreCase(vLoc.getLanguage())) continue;
                                    int score = 0;
                                    String name = v.getName() != null ? v.getName().toLowerCase(Locale.ROOT) : "";
                                    if ("CO".equalsIgnoreCase(vLoc.getCountry())) score += 100;
                                    else if ("MX".equalsIgnoreCase(vLoc.getCountry()) || "US".equalsIgnoreCase(vLoc.getCountry())) score += 40;
                                    if (!v.isNetworkConnectionRequired()) score += 20;
                                    if (name.contains("female") || name.contains("salome") || name.contains("sfg") || name.contains("es-co")) score += 30;
                                    if (score > bestScore) {
                                        bestScore = score;
                                        bestVoice = v;
                                    }
                                }
                            }
                            if (bestVoice != null) {
                                tts.setVoice(bestVoice);
                            }
                        } catch (Exception ignored) {}
                    }

                    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override
                        public void onStart(String utteranceId) {}

                        @Override
                        public void onDone(String utteranceId) {
                            abandonAudioFocus();
                        }

                        @Override
                        public void onError(String utteranceId) {
                            abandonAudioFocus();
                        }
                    });

                    ttsReady = true;
                    List<String> toSpeak;
                    synchronized (pendingSpeech) {
                        toSpeak = new ArrayList<>(pendingSpeech);
                        pendingSpeech.clear();
                    }
                    for (String text : toSpeak) {
                        speakInternal(text);
                    }
                }
            });
        } catch (Exception ignored) {}
    }

    private void requestAudioFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (audioFocusRequest == null) {
                    AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build();
                    audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                        .setAudioAttributes(attrs)
                        .build();
                }
                audioManager.requestAudioFocus(audioFocusRequest);
            } else {
                audioManager.requestAudioFocus(
                    null,
                    AudioManager.STREAM_MUSIC,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
                );
            }
        } catch (Exception ignored) {}
    }

    private void abandonAudioFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) {
                audioManager.abandonAudioFocusRequest(audioFocusRequest);
            } else {
                audioManager.abandonAudioFocus(null);
            }
        } catch (Exception ignored) {}
    }

    private void speakInternal(String text) {
        if (text == null || text.trim().isEmpty()) return;
        if (!ttsReady || tts == null) {
            synchronized (pendingSpeech) {
                pendingSpeech.add(text);
            }
            ensurePluginTts();
            return;
        }
        try {
            requestAudioFocus();
            tts.speak(text, TextToSpeech.QUEUE_ADD, null, "rq_plg_" + System.currentTimeMillis());
        } catch (Exception ignored) {}
    }

    @PluginMethod
    public void checkAndRequestPermissions(PluginCall call) {
        boolean backgroundCapture = call.getBoolean("backgroundCapture", false);
        boolean locGranted = getPermissionState("location") == PermissionState.GRANTED;
        boolean needNotif = backgroundCapture
            && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            && getPermissionState("notifications") != PermissionState.GRANTED;

        if (locGranted && !needNotif) {
            resolvePermissionStatus(call);
            return;
        }

        if (needNotif && !locGranted) {
            requestPermissionForAliases(new String[]{"location", "notifications"}, call, "onPermissionResult");
        } else if (!locGranted) {
            requestPermissionForAlias("location", call, "onPermissionResult");
        } else {
            requestPermissionForAlias("notifications", call, "onPermissionResult");
        }
    }

    @PermissionCallback
    private void onPermissionResult(PluginCall call) {
        resolvePermissionStatus(call);
    }

    private void resolvePermissionStatus(PluginCall call) {
        boolean granted = getPermissionState("location") == PermissionState.GRANTED;
        boolean gpsEnabled = isLocationServiceEnabled();

        JSObject res = new JSObject();
        res.put("granted", granted);
        res.put("gpsEnabled", gpsEnabled);
        res.put("canAskAgain", true);
        if (!granted) {
            res.put("message", "Debes permitir el acceso a la ubicación para usar el mapa y grabar rutas.");
        } else if (!gpsEnabled) {
            res.put("message", "El GPS del teléfono está apagado. Actívalo para continuar.");
        } else {
            res.put("message", "");
        }
        call.resolve(res);
    }

    @PluginMethod
    public void openLocationSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        JSObject res = new JSObject();
        res.put("ok", true);
        call.resolve(res);
    }

    @PluginMethod
    public void startForegroundCapture(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) {
            call.reject("Permiso de ubicación requerido para grabar la ruta.", "PERMISSION_DENIED");
            return;
        }

        String routeName = call.getString("routeName", "Ruta en vivo");
        String company = call.getString("company", "RutaQuilla");
        String mode = call.getString("mode", LocationCaptureService.MODE_CAPTURE);

        LocationCaptureService.setListener(point -> {
            JSObject payload = new JSObject();
            payload.put("lat", point.lat);
            payload.put("lng", point.lng);
            payload.put("accuracy", point.accuracy);
            payload.put("timestamp", point.timestamp);
            if (point.speed >= 0f) {
                payload.put("speed", point.speed);
            }
            notifyListeners("locationUpdate", payload);
        });

        Intent serviceIntent = new Intent(getContext(), LocationCaptureService.class);
        serviceIntent.setAction(LocationCaptureService.ACTION_START);
        serviceIntent.putExtra(LocationCaptureService.EXTRA_ROUTE_NAME, routeName);
        serviceIntent.putExtra(LocationCaptureService.EXTRA_COMPANY, company);
        serviceIntent.putExtra(LocationCaptureService.EXTRA_MODE, mode);

        ContextCompat.startForegroundService(getContext(), serviceIntent);

        JSObject res = new JSObject();
        res.put("started", true);
        call.resolve(res);
    }

    @PluginMethod
    public void setNavTarget(PluginCall call) {
        Double lat = call.getDouble("lat");
        Double lng = call.getDouble("lng");
        if (lat == null || lng == null) {
            call.reject("lat y lng son obligatorios");
            return;
        }
        String label = call.getString("label", "tu parada");
        String routeName = call.getString("routeName", "");

        Intent intent = new Intent(getContext(), LocationCaptureService.class);
        intent.setAction(LocationCaptureService.ACTION_SET_NAV_TARGET);
        intent.putExtra(LocationCaptureService.EXTRA_TARGET_LAT, lat);
        intent.putExtra(LocationCaptureService.EXTRA_TARGET_LNG, lng);
        intent.putExtra(LocationCaptureService.EXTRA_TARGET_LABEL, label);
        if (routeName != null && !routeName.isEmpty()) {
            intent.putExtra(LocationCaptureService.EXTRA_ROUTE_NAME, routeName);
        }
        try {
            getContext().startService(intent);
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void clearNavTarget(PluginCall call) {
        Intent intent = new Intent(getContext(), LocationCaptureService.class);
        intent.setAction(LocationCaptureService.ACTION_CLEAR_NAV_TARGET);
        try {
            getContext().startService(intent);
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        speakInternal(text);
        call.resolve();
    }

    @PluginMethod
    public void notify(PluginCall call) {
        String title = call.getString("title", "RutaQuilla");
        String body = call.getString("body", "");
        Context ctx = getContext();
        if (ctx != null) {
            LocationCaptureService.ensureAlertChannel(ctx);
            Intent openIntent = new Intent(ctx, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                piFlags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent contentIntent = PendingIntent.getActivity(ctx, 0, openIntent, piFlags);

            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                Notification notif = new NotificationCompat.Builder(ctx, LocationCaptureService.ALERT_CHANNEL_ID)
                    .setContentTitle(title)
                    .setContentText(body)
                    .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                    .setSmallIcon(R.mipmap.ic_launcher_round)
                    .setAutoCancel(true)
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setCategory(NotificationCompat.CATEGORY_NAVIGATION)
                    .setVibrate(new long[]{0L, 300L, 150L, 300L, 150L, 500L})
                    .setContentIntent(contentIntent)
                    .build();
                nm.notify(7450, notif);
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void updateCaptureNotification(PluginCall call) {
        int points = call.getInt("points", 0);
        Intent intent = new Intent(getContext(), LocationCaptureService.class);
        intent.setAction(LocationCaptureService.ACTION_UPDATE_COUNT);
        intent.putExtra(LocationCaptureService.EXTRA_POINTS, points);
        try {
            getContext().startService(intent);
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void stopForegroundCapture(PluginCall call) {
        LocationCaptureService.setListener(null);
        List<LocationCaptureService.CapturedPoint> buffered = LocationCaptureService.drainBufferedPoints();

        Intent stopIntent = new Intent(getContext(), LocationCaptureService.class);
        try {
            getContext().stopService(stopIntent);
        } catch (Exception ignored) {}

        JSArray arr = new JSArray();
        for (LocationCaptureService.CapturedPoint pt : buffered) {
            JSObject obj = new JSObject();
            obj.put("lat", pt.lat);
            obj.put("lng", pt.lng);
            obj.put("accuracy", pt.accuracy);
            obj.put("timestamp", pt.timestamp);
            arr.put(obj);
        }

        JSObject res = new JSObject();
        res.put("stopped", true);
        res.put("bufferedPoints", arr);
        call.resolve(res);
    }

    @Override
    protected void handleOnDestroy() {
        LocationCaptureService.setListener(null);
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {}
            tts = null;
        }
        abandonAudioFocus();
        super.handleOnDestroy();
    }
}
