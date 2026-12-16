package me.rutaquilla.app.location;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import me.rutaquilla.app.MainActivity;
import me.rutaquilla.app.R;

public class LocationCaptureService extends Service {
    public static final String ACTION_START = "me.rutaquilla.app.action.START_CAPTURE";
    public static final String ACTION_UPDATE_COUNT = "me.rutaquilla.app.action.UPDATE_COUNT";
    public static final String ACTION_STOP = "me.rutaquilla.app.action.STOP_CAPTURE";
    public static final String ACTION_SET_NAV_TARGET = "me.rutaquilla.app.action.SET_NAV_TARGET";
    public static final String ACTION_CLEAR_NAV_TARGET = "me.rutaquilla.app.action.CLEAR_NAV_TARGET";

    public static final String EXTRA_ROUTE_NAME = "routeName";
    public static final String EXTRA_COMPANY = "company";
    public static final String EXTRA_POINTS = "points";
    public static final String EXTRA_MODE = "mode";
    public static final String EXTRA_TARGET_LAT = "targetLat";
    public static final String EXTRA_TARGET_LNG = "targetLng";
    public static final String EXTRA_TARGET_LABEL = "targetLabel";

    public static final String MODE_CAPTURE = "capture";
    public static final String MODE_NAVIGATION = "navigation";

    private static final String CHANNEL_ID = "rutaquilla_gps_capture";
    public static final String ALERT_CHANNEL_ID = "rutaquilla_nav_alerts";
    public static final int NOTIFICATION_ID = 7401;
    private static final int ALERT_NOTIFICATION_BASE_ID = 7420;
    private static final int MAX_BUFFER_POINTS = 2500;

    public static class CapturedPoint {
        public final double lat;
        public final double lng;
        public final float accuracy;
        public final long timestamp;
        public final float speed;
        public final float bearing;

        public CapturedPoint(double lat, double lng, float accuracy, long timestamp, float speed, float bearing) {
            this.lat = lat;
            this.lng = lng;
            this.accuracy = accuracy;
            this.timestamp = timestamp;
            this.speed = speed;
            this.bearing = bearing;
        }
    }

    public interface PointListener {
        void onPoint(CapturedPoint point);
    }

    private static final List<CapturedPoint> buffer = new ArrayList<>();
    private static volatile PointListener activeListener;
    private static volatile boolean navAlertsOwnedNatively = false;
    private static volatile boolean serviceRunning = false;

    public static boolean isServiceRunning() {
        return serviceRunning;
    }

    public static boolean isNavAlertsOwnedNatively() {
        return navAlertsOwnedNatively;
    }

    public static void setListener(@Nullable PointListener listener) {
        activeListener = listener;
    }

    public static List<CapturedPoint> drainBufferedPoints() {
        synchronized (buffer) {
            List<CapturedPoint> copy = new ArrayList<>(buffer);
            buffer.clear();
            return copy;
        }
    }

    public static void clearBuffer() {
        synchronized (buffer) {
            buffer.clear();
        }
    }

    public static void ensureAlertChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && context != null) {
            NotificationManager nm = context.getSystemService(NotificationManager.class);
            if (nm != null && nm.getNotificationChannel(ALERT_CHANNEL_ID) == null) {
                NotificationChannel alertChannel = new NotificationChannel(
                    ALERT_CHANNEL_ID,
                    "Alertas de bajada",
                    NotificationManager.IMPORTANCE_HIGH
                );
                alertChannel.setDescription("Avisos para solicitar parada y bajar del bus a tiempo.");
                alertChannel.enableVibration(true);
                alertChannel.setVibrationPattern(new long[]{0L, 300L, 150L, 300L, 150L, 500L});
                nm.createNotificationChannel(alertChannel);
            }
        }
    }

    private LocationManager locationManager;
    private LocationListener locationListener;
    private PowerManager.WakeLock wakeLock;
    private String mode = MODE_CAPTURE;
    private String currentRouteName = "Ruta en vivo";
    private String currentCompany = "RutaQuilla";
    private int displayedPoints = 0;

    // Navigation target & geofence state
    private boolean hasNavTarget = false;
    private double targetLat = 0.0;
    private double targetLng = 0.0;
    private String targetLabel = "tu parada";
    private float lastDistanceToTarget = Float.MAX_VALUE;
    private long lastOngoingNotifUpdateMs = 0L;
    private final Set<Integer> firedThresholds = new HashSet<>();

    // Native TTS, MediaPlayer & AudioFocus
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private final List<String> pendingSpeech = new ArrayList<>();
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;
    private MediaPlayer mediaPlayer;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        ensureAlertChannel(this);
        locationManager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        initTts();
    }

    private void initTts() {
        if (tts != null) return;
        try {
            tts = new TextToSpeech(this, status -> {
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

                    tts.setSpeechRate(1.04f);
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
                                    if (name.contains("ximena") || name.contains("salome") || name.contains("female") || name.contains("sfg") || name.contains("es-co")) score += 30;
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
                        speakText(text);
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

    private void speakText(String text) {
        if (text == null || text.trim().isEmpty()) return;
        if (!ttsReady || tts == null) {
            synchronized (pendingSpeech) {
                pendingSpeech.add(text);
            }
            if (tts == null) initTts();
            return;
        }
        try {
            requestAudioFocus();
            String utteranceId = "rq_srv_" + System.currentTimeMillis();
            tts.speak(text, TextToSpeech.QUEUE_ADD, null, utteranceId);
        } catch (Exception ignored) {}
    }

    private void stopForegroundAndClearNotifications() {
        serviceRunning = false;
        hasNavTarget = false;
        firedThresholds.clear();
        lastDistanceToTarget = Float.MAX_VALUE;
        navAlertsOwnedNatively = false;
        stopLocationUpdates();
        releaseMediaPlayer();
        try {
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        } catch (Exception ignored) {}
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.cancel(NOTIFICATION_ID);
                nm.cancel(ALERT_NOTIFICATION_BASE_ID + 150);
                nm.cancel(ALERT_NOTIFICATION_BASE_ID + 400);
                nm.cancel(ALERT_NOTIFICATION_BASE_ID + 1000);
                nm.cancel(7450);
            }
        } catch (Exception ignored) {}
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            stopForegroundAndClearNotifications();
            stopSelf();
            return START_NOT_STICKY;
        }

        String action = intent.getAction() != null ? intent.getAction() : ACTION_START;

        if (ACTION_STOP.equals(action)) {
            stopForegroundAndClearNotifications();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_SET_NAV_TARGET.equals(action)) {
            if (!serviceRunning) {
                stopForegroundAndClearNotifications();
                stopSelf();
                return START_NOT_STICKY;
            }
            double newLat = intent.getDoubleExtra(EXTRA_TARGET_LAT, 0.0);
            double newLng = intent.getDoubleExtra(EXTRA_TARGET_LNG, 0.0);
            String newLabel = intent.getStringExtra(EXTRA_TARGET_LABEL);
            String rn = intent.getStringExtra(EXTRA_ROUTE_NAME);
            if (rn != null && !rn.trim().isEmpty()) {
                currentRouteName = rn.trim();
            }
            if (newLabel != null && !newLabel.trim().isEmpty()) {
                targetLabel = newLabel.trim();
            }

            boolean targetChanged = !hasNavTarget;
            if (hasNavTarget) {
                float[] d = new float[1];
                Location.distanceBetween(targetLat, targetLng, newLat, newLng, d);
                if (d[0] > 15f) {
                    targetChanged = true;
                }
            }

            targetLat = newLat;
            targetLng = newLng;
            hasNavTarget = true;
            if (targetChanged) {
                firedThresholds.clear();
                lastDistanceToTarget = Float.MAX_VALUE;
            }
            navAlertsOwnedNatively = MODE_NAVIGATION.equals(mode) && hasNavTarget;

            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.notify(NOTIFICATION_ID, buildNotification(displayedPoints));
            }
            return START_NOT_STICKY;
        }

        if (ACTION_CLEAR_NAV_TARGET.equals(action)) {
            if (!serviceRunning) {
                stopForegroundAndClearNotifications();
                stopSelf();
                return START_NOT_STICKY;
            }
            hasNavTarget = false;
            firedThresholds.clear();
            lastDistanceToTarget = Float.MAX_VALUE;
            navAlertsOwnedNatively = false;

            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.notify(NOTIFICATION_ID, buildNotification(displayedPoints));
            }
            return START_NOT_STICKY;
        }

        if (ACTION_UPDATE_COUNT.equals(action)) {
            if (!serviceRunning) {
                stopForegroundAndClearNotifications();
                stopSelf();
                return START_NOT_STICKY;
            }
            displayedPoints = intent.getIntExtra(EXTRA_POINTS, displayedPoints);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.notify(NOTIFICATION_ID, buildNotification(displayedPoints));
            }
            return START_NOT_STICKY;
        }

        String nextMode = MODE_CAPTURE;
        String m = intent.getStringExtra(EXTRA_MODE);
        if (MODE_NAVIGATION.equals(m)) {
            nextMode = MODE_NAVIGATION;
        }
        String rn = intent.getStringExtra(EXTRA_ROUTE_NAME);
        String co = intent.getStringExtra(EXTRA_COMPANY);
        if (rn != null && !rn.trim().isEmpty()) currentRouteName = rn.trim();
        if (co != null && !co.trim().isEmpty()) currentCompany = co.trim();

        boolean modeChanged = !nextMode.equals(mode);
        mode = nextMode;

        if (MODE_CAPTURE.equals(mode)) {
            clearBuffer();
            displayedPoints = 0;
            hasNavTarget = false;
            firedThresholds.clear();
            lastDistanceToTarget = Float.MAX_VALUE;
            navAlertsOwnedNatively = false;
        } else {
            navAlertsOwnedNatively = hasNavTarget;
        }

        serviceRunning = true;
        int fgType = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
            ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
            : 0;
        ServiceCompat.startForeground(this, NOTIFICATION_ID, buildNotification(0), fgType);

        acquireWakeLock();
        if (modeChanged && locationListener != null) {
            stopLocationUpdates();
            acquireWakeLock();
        }
        startLocationUpdates();

        return START_NOT_STICKY;
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Captura GPS de rutas",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Mantiene activo el rastreo GPS mientras grabas o navegas un recorrido.");
            channel.setShowBadge(false);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) {
                nm.createNotificationChannel(channel);
            }
        }
    }

    private PendingIntent createMainActivityIntent() {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getActivity(this, 0, openIntent, piFlags);
    }

    private Notification buildNotification(int points) {
        PendingIntent contentIntent = createMainActivityIntent();

        if (MODE_NAVIGATION.equals(mode)) {
            String navText;
            if (hasNavTarget && lastDistanceToTarget < Float.MAX_VALUE) {
                navText = currentRouteName + " · Bájate en ~" + Math.round(lastDistanceToTarget) + " m";
            } else {
                navText = currentRouteName + " · Seguimiento activo";
            }

            Intent stopSelfIntent = new Intent(this, LocationCaptureService.class);
            stopSelfIntent.setAction(ACTION_STOP);
            int stopFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                stopFlags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent stopPendingIntent = PendingIntent.getService(this, 1, stopSelfIntent, stopFlags);

            return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("RutaQuilla · Navegando")
                .setContentText(navText)
                .setSmallIcon(R.mipmap.ic_launcher_round)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setCategory(NotificationCompat.CATEGORY_NAVIGATION)
                .setContentIntent(contentIntent)
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Detener", stopPendingIntent)
                .build();
        }

        String subText = points > 0
            ? currentRouteName + " (" + points + " puntos)"
            : currentRouteName + " · " + currentCompany;

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("RutaQuilla · Grabando recorrido")
            .setContentText(subText)
            .setSmallIcon(R.mipmap.ic_launcher_round)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_NAVIGATION)
            .setContentIntent(contentIntent)
            .build();
    }

    private void releaseMediaPlayer() {
        if (mediaPlayer != null) {
            try {
                if (mediaPlayer.isPlaying()) mediaPlayer.stop();
                mediaPlayer.release();
            } catch (Exception ignored) {}
            mediaPlayer = null;
        }
    }

    private void playAssetClipOrSpeak(String assetPath, String fallbackText) {
        releaseMediaPlayer();
        AssetFileDescriptor afd = null;
        try {
            afd = getAssets().openFd(assetPath);
            MediaPlayer mp = new MediaPlayer();
            mp.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            );
            mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
            afd.close();
            afd = null;

            mp.setOnCompletionListener(player -> {
                releaseMediaPlayer();
                abandonAudioFocus();
            });
            mp.setOnErrorListener((player, what, extra) -> {
                releaseMediaPlayer();
                abandonAudioFocus();
                speakText(fallbackText);
                return true;
            });

            mediaPlayer = mp;
            requestAudioFocus();
            mp.prepare();
            mp.start();
        } catch (Exception e) {
            if (afd != null) {
                try { afd.close(); } catch (Exception ignored) {}
            }
            releaseMediaPlayer();
            speakText(fallbackText);
        }
    }

    private void fireAlightAlert(String title, String body, int thresholdMeters) {
        ensureAlertChannel(this);
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            Notification notif = new NotificationCompat.Builder(this, ALERT_CHANNEL_ID)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setSmallIcon(R.mipmap.ic_launcher_round)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_NAVIGATION)
                .setVibrate(new long[]{0L, 300L, 150L, 300L, 150L, 500L})
                .setContentIntent(createMainActivityIntent())
                .build();
            nm.notify(ALERT_NOTIFICATION_BASE_ID + thresholdMeters, notif);
        }
        playAssetClipOrSpeak("public/audio/voice/alight_" + thresholdMeters + ".mp3", body);
    }

    private void evaluateNavGeofence(CapturedPoint pt) {
        if (!serviceRunning || !MODE_NAVIGATION.equals(mode) || !hasNavTarget) return;

        float[] results = new float[1];
        Location.distanceBetween(pt.lat, pt.lng, targetLat, targetLng, results);
        float dist = results[0];

        boolean approaching = dist < lastDistanceToTarget;
        if (approaching) {
            if (dist <= 150f) {
                firedThresholds.add(1000);
                firedThresholds.add(400);
                if (!firedThresholds.contains(150)) {
                    firedThresholds.add(150);
                    fireAlightAlert(
                        "¡Solicita la parada ahora!",
                        "Solicita la parada ahora. Bájate cerca de " + targetLabel + ".",
                        150
                    );
                }
            } else if (dist <= 400f) {
                firedThresholds.add(1000);
                if (!firedThresholds.contains(400)) {
                    firedThresholds.add(400);
                    fireAlightAlert(
                        "Prepárate para bajar",
                        "En 400 metros te bajas. Ve acercándote a la puerta.",
                        400
                    );
                }
            } else if (dist <= 1000f) {
                if (!firedThresholds.contains(1000)) {
                    firedThresholds.add(1000);
                    fireAlightAlert(
                        "Parada próxima",
                        "Tu parada está a 1 kilómetro. Prepárate.",
                        1000
                    );
                }
            }
        }

        lastDistanceToTarget = dist;

        long now = System.currentTimeMillis();
        if (serviceRunning && now - lastOngoingNotifUpdateMs >= 10_000L) {
            lastOngoingNotifUpdateMs = now;
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.notify(NOTIFICATION_ID, buildNotification(displayedPoints));
            }
        }
    }

    private void acquireWakeLock() {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "RutaQuilla::GpsCaptureWakeLock");
                    wakeLock.setReferenceCounted(false);
                }
            }
            if (wakeLock != null && !wakeLock.isHeld()) {
                wakeLock.acquire(3 * 60 * 60 * 1000L);
            }
        } catch (Exception ignored) {}
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {}
    }

    private void startLocationUpdates() {
        if (locationManager == null) return;
        if (ActivityCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION)
                != PackageManager.PERMISSION_GRANTED
            && ActivityCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION)
                != PackageManager.PERMISSION_GRANTED) {
            return;
        }

        if (locationListener != null) {
            return;
        }

        locationListener = new LocationListener() {
            @Override
            public void onLocationChanged(@NonNull Location location) {
                CapturedPoint pt = new CapturedPoint(
                    location.getLatitude(),
                    location.getLongitude(),
                    location.hasAccuracy() ? location.getAccuracy() : 20f,
                    location.getTime() > 0 ? location.getTime() : System.currentTimeMillis(),
                    location.hasSpeed() ? location.getSpeed() : -1f,
                    location.hasBearing() ? location.getBearing() : -1f
                );

                if (!MODE_NAVIGATION.equals(mode)) {
                    synchronized (buffer) {
                        if (buffer.size() < MAX_BUFFER_POINTS) {
                            buffer.add(pt);
                        }
                    }
                } else {
                    evaluateNavGeofence(pt);
                }

                PointListener listener = activeListener;
                if (listener != null) {
                    listener.onPoint(pt);
                }
            }

            @Override
            public void onStatusChanged(String provider, int status, Bundle extras) {}

            @Override
            public void onProviderEnabled(@NonNull String provider) {}

            @Override
            public void onProviderDisabled(@NonNull String provider) {}
        };

        long gpsInterval = MODE_NAVIGATION.equals(mode) ? 2000L : 3000L;
        float gpsMinDist = MODE_NAVIGATION.equals(mode) ? 3f : 5f;

        try {
            if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                locationManager.requestLocationUpdates(
                    LocationManager.GPS_PROVIDER,
                    gpsInterval,
                    gpsMinDist,
                    locationListener,
                    Looper.getMainLooper()
                );
            }
            if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                locationManager.requestLocationUpdates(
                    LocationManager.NETWORK_PROVIDER,
                    6000L,
                    12f,
                    locationListener,
                    Looper.getMainLooper()
                );
            }
        } catch (SecurityException ignored) {}
    }

    private void stopLocationUpdates() {
        if (locationManager != null && locationListener != null) {
            try {
                locationManager.removeUpdates(locationListener);
            } catch (Exception ignored) {}
            locationListener = null;
        }
        releaseWakeLock();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        stopForegroundAndClearNotifications();
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        stopForegroundAndClearNotifications();
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {}
            tts = null;
        }
        abandonAudioFocus();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
