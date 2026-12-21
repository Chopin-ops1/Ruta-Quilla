package me.rutaquilla.app.updater;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "NativeUpdater")
public class NativeUpdaterPlugin extends Plugin {

    private static final String UPDATE_DIR = "updates";
    private static final String APK_FILENAME = "RutaQuilla-update.apk";
    private static final long MAX_APK_BYTES = 50L * 1024L * 1024L;
    private static final Set<String> ALLOWED_UPDATE_HOSTS = new HashSet<>(Arrays.asList(
        "rutaquilla.me",
        "www.rutaquilla.me",
        "app.rutaquilla.me",
        "github.com"
    ));
    private static final String ALLOWED_GITHUB_PATH_PREFIX = "/chopin-ops1/ruta-quilla/releases/";
    // GitHub Releases redirige el archivo a su CDN de objetos.
    private static final Set<String> ALLOWED_REDIRECT_HOSTS = new HashSet<>(Arrays.asList(
        "release-assets.githubusercontent.com",
        "objects.githubusercontent.com"
    ));
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private boolean isAllowedUpdateUrl(URL url) {
        if (url == null) return false;
        if (!"https".equalsIgnoreCase(url.getProtocol())) return false;
        String host = url.getHost();
        String path = url.getPath();
        if (host == null || path == null) return false;
        String normalizedHost = host.toLowerCase(Locale.ROOT);
        String normalizedPath = path.toLowerCase(Locale.ROOT);
        if (ALLOWED_UPDATE_HOSTS.contains(normalizedHost)) {
            if ("github.com".equals(normalizedHost)) {
                return normalizedPath.startsWith(ALLOWED_GITHUB_PATH_PREFIX)
                    && normalizedPath.endsWith(".apk");
            }
            return normalizedPath.endsWith(".apk");
        }
        if (ALLOWED_REDIRECT_HOSTS.contains(normalizedHost)) {
            return normalizedPath.startsWith("/github-production-release-asset")
                || normalizedPath.endsWith(".apk");
        }
        return false;
    }

    private boolean hasValidApkMagicBytes(File file) {
        if (file == null || !file.exists() || file.length() < 4) return false;
        byte[] header = new byte[4];
        try (FileInputStream fis = new FileInputStream(file)) {
            int read = fis.read(header);
            return read == 4
                && header[0] == 0x50
                && header[1] == 0x4B
                && header[2] == 0x03
                && header[3] == 0x04;
        } catch (Exception e) {
            return false;
        }
    }

    private File getApkFile() {
        File dir = new File(getContext().getCacheDir(), UPDATE_DIR);
        if (!dir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
        }
        return new File(dir, APK_FILENAME);
    }

    private boolean canRequestInstalls() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            return getContext().getPackageManager().canRequestPackageInstalls();
        }
        return true;
    }

    private void openUnknownSourcesSettings() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent intent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName())
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        }
    }

    private void launchApkInstaller(File apkFile) {
        Context ctx = getContext();
        Uri contentUri = FileProvider.getUriForFile(
            ctx,
            ctx.getPackageName() + ".fileprovider",
            apkFile
        );
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(contentUri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        ctx.startActivity(intent);
    }

    @PluginMethod
    public void canInstallPackages(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", canRequestInstalls());
        call.resolve(ret);
    }

    @PluginMethod
    public void openInstallPermissionSettings(PluginCall call) {
        openUnknownSourcesSettings();
        call.resolve();
    }

    @PluginMethod
    public void installDownloadedUpdate(PluginCall call) {
        File apkFile = getApkFile();
        if (!apkFile.exists() || apkFile.length() < 100_000L) {
            call.reject("No hay ninguna actualización descargada lista para instalar.");
            return;
        }
        if (!hasValidApkMagicBytes(apkFile)) {
            //noinspection ResultOfMethodCallIgnored
            apkFile.delete();
            call.reject("El archivo descargado no es un paquete APK válido.");
            return;
        }
        if (!canRequestInstalls()) {
            openUnknownSourcesSettings();
            JSObject ret = new JSObject();
            ret.put("status", "permission_required");
            call.resolve(ret);
            return;
        }
        try {
            launchApkInstaller(apkFile);
            JSObject ret = new JSObject();
            ret.put("status", "installing");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("No se pudo abrir el instalador de Android: " + e.getMessage());
        }
    }

    @PluginMethod
    public void downloadAndInstallUpdate(PluginCall call) {
        String rawUrl = call.getString("url", "");
        final String targetUrl = rawUrl != null ? rawUrl.trim() : "";
        try {
            if (targetUrl.isEmpty() || !isAllowedUpdateUrl(new URL(targetUrl))) {
                call.reject("Enlace de actualización no válido o fuera del dominio oficial.");
                return;
            }
        } catch (Exception e) {
            call.reject("Enlace de actualización no válido.");
            return;
        }

        executor.execute(() -> {
            HttpURLConnection conn = null;
            File tmpFile = null;
            try {
                File apkFile = getApkFile();
                if (apkFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    apkFile.delete();
                }
                tmpFile = new File(apkFile.getParentFile(), APK_FILENAME + ".tmp");
                if (tmpFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tmpFile.delete();
                }

                String currentUrl = targetUrl;
                int redirects = 0;
                boolean connected = false;
                while (redirects < 5) {
                    URL url = new URL(currentUrl);
                    if (!isAllowedUpdateUrl(url)) {
                        throw new IllegalStateException("Origen de descarga no autorizado.");
                    }
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.setInstanceFollowRedirects(false);
                    conn.setRequestProperty("User-Agent", "RutaQuilla-Android-Updater");
                    int code = conn.getResponseCode();
                    if (code == HttpURLConnection.HTTP_MOVED_PERM
                        || code == HttpURLConnection.HTTP_MOVED_TEMP
                        || code == 307
                        || code == 308) {
                        String location = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (location == null || location.trim().isEmpty()) {
                            throw new IllegalStateException("Redirección de descarga no segura.");
                        }
                        URL nextUrl = new URL(url, location.trim());
                        if (!isAllowedUpdateUrl(nextUrl)) {
                            throw new IllegalStateException("Redirección de descarga fuera del dominio oficial.");
                        }
                        currentUrl = nextUrl.toString();
                        redirects++;
                        continue;
                    }
                    if (code < 200 || code >= 300) {
                        throw new IllegalStateException("Servidor respondió con estado " + code);
                    }
                    connected = true;
                    break;
                }

                if (!connected || conn == null) {
                    throw new IllegalStateException("No se pudo conectar al servidor tras redirecciones.");
                }

                long totalBytes = conn.getContentLengthLong();
                if (totalBytes > MAX_APK_BYTES) {
                    throw new IllegalStateException("El archivo excede el tamaño máximo permitido.");
                }
                long downloadedBytes = 0;
                int lastPercent = -1;

                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(tmpFile)) {
                    byte[] buffer = new byte[16 * 1024];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        downloadedBytes += read;
                        if (downloadedBytes > MAX_APK_BYTES) {
                            throw new IllegalStateException("El archivo excede el tamaño máximo permitido.");
                        }
                        out.write(buffer, 0, read);
                        int percent = totalBytes > 0
                            ? (int) Math.min(99, (downloadedBytes * 100L) / totalBytes)
                            : 0;
                        if (percent != lastPercent && (percent % 2 == 0 || percent == 99)) {
                            lastPercent = percent;
                            JSObject prog = new JSObject();
                            prog.put("phase", "downloading");
                            prog.put("progress", percent);
                            prog.put("downloadedBytes", downloadedBytes);
                            prog.put("totalBytes", totalBytes);
                            notifyListeners("updateProgress", prog);
                        }
                    }
                    out.flush();
                }

                if (!tmpFile.exists() || tmpFile.length() < 100_000L) {
                    throw new IllegalStateException("El archivo descargado está incompleto.");
                }

                if (!hasValidApkMagicBytes(tmpFile)) {
                    throw new IllegalStateException("El archivo descargado no corresponde a un paquete APK válido.");
                }

                if (!tmpFile.renameTo(apkFile)) {
                    throw new IllegalStateException("No se pudo preparar el archivo para instalar.");
                }

                JSObject ready = new JSObject();
                ready.put("phase", "ready");
                ready.put("progress", 100);
                ready.put("downloadedBytes", apkFile.length());
                ready.put("totalBytes", apkFile.length());
                notifyListeners("updateProgress", ready);

                if (!canRequestInstalls()) {
                    if (getActivity() != null) {
                        getActivity().runOnUiThread(() -> {
                            openUnknownSourcesSettings();
                            JSObject ret = new JSObject();
                            ret.put("status", "permission_required");
                            ret.put("fileReady", true);
                            call.resolve(ret);
                        });
                    } else {
                        JSObject ret = new JSObject();
                        ret.put("status", "permission_required");
                        ret.put("fileReady", true);
                        call.resolve(ret);
                    }
                    return;
                }

                if (getActivity() != null) {
                    getActivity().runOnUiThread(() -> {
                        try {
                            launchApkInstaller(apkFile);
                            JSObject ret = new JSObject();
                            ret.put("status", "installing");
                            call.resolve(ret);
                        } catch (Exception e) {
                            call.reject("No se pudo iniciar la instalación: " + e.getMessage());
                        }
                    });
                } else {
                    launchApkInstaller(apkFile);
                    JSObject ret = new JSObject();
                    ret.put("status", "installing");
                    call.resolve(ret);
                }
            } catch (Exception e) {
                if (tmpFile != null && tmpFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tmpFile.delete();
                }
                call.reject("No se pudo descargar la actualización: " + e.getMessage());
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        });
    }
}
