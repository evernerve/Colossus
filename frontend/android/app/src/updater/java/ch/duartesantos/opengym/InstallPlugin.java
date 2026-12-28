package ch.duartesantos.opengym;

import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * Minimal local Capacitor plugin that opens the Android package installer
 * for an APK file stored in the app's cache directory.
 *
 * Usage from JS:
 *   import { registerPlugin } from '@capacitor/core';
 *   const Install = registerPlugin('Install');
 *   await Install.installApk({ fileName: 'opengym-update.apk', sha256: '<64 hex>' });
 *
 * The file is streamed through SHA-256 first and a mismatch is refused (and the file deleted)
 * before the installer opens: the APK is ~300 MB, too big to hash in the WebView. Both arguments
 * are required and checked (UpdateFile): only the update's own name in the cache directory, and
 * only with a hash. A call without one used to install unchecked.
 */
@CapacitorPlugin(name = "Install")
public class InstallPlugin extends Plugin {

    @PluginMethod
    public void installApk(PluginCall call) {
        String fileName = call.getString("fileName");
        if (!UpdateFile.nameOk(fileName)) {
            call.reject("not an update file name");
            return;
        }
        String expected = call.getString("sha256");
        if (!UpdateFile.hashOk(expected)) {
            call.reject("sha256 is required");
            return;
        }

        File file = new File(getContext().getCacheDir(), fileName);
        if (!file.exists()) {
            call.reject("APK file not found: " + fileName);
            return;
        }

        try {
            if (!expected.equalsIgnoreCase(sha256(file))) {
                file.delete();
                call.reject("SHA-256 mismatch: the download may be corrupted or tampered with");
                return;
            }
        } catch (Exception e) {
            call.reject("Could not check the download: " + e.getMessage());
            return;
        }

        Uri uri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                file
        );

        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, "application/vnd.android.package-archive");
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);

        getContext().startActivity(intent);
        call.resolve();
    }

    /**
     * Puts the new APK together from the installed one and the parts of the release's that changed
     * (ApkPatch), in the cache under `fileName`. `recipe` is the recipe's file name there, `url` the
     * release's APK. Resolves with { bytes }, what was downloaded; installApk checks the result.
     * Rejects when it does not work out, and the page then downloads the whole APK instead.
     */
    @PluginMethod
    public void patchApk(PluginCall call) {
        String fileName = call.getString("fileName");
        String recipeName = call.getString("recipe");
        String url = call.getString("url");
        if (!UpdateFile.nameOk(fileName) || !(fileName + ".recipe").equals(recipeName) || !UpdateFile.urlOk(url)) {
            call.reject("not an update");
            return;
        }
        // Copying 200 MB and a download: off the thread the plugins share.
        new Thread(() -> {
            File cache = getContext().getCacheDir();
            File recipe = new File(cache, recipeName);
            File out = new File(cache, fileName);
            long[] told = { 0 };
            try (InputStream in = new FileInputStream(recipe)) {
                out.delete();
                long bytes = ApkPatch.build(in, new File(getContext().getApplicationInfo().sourceDir),
                        (from, to) -> range(url, from, to), out, 0.8, (done, total) -> {
                            long now = System.currentTimeMillis();
                            if (done < total && now - told[0] < 100) return;
                            told[0] = now;
                            notifyListeners("patchProgress", new JSObject().put("bytes", done).put("contentLength", total));
                        });
                call.resolve(new JSObject().put("bytes", bytes));
            } catch (Exception e) {
                out.delete();
                call.reject("Could not build the update: " + e.getMessage());
            } finally {
                recipe.delete();
            }
        }, "update").start();
    }

    /** Bytes [from, to) of a release file. GitHub answers 206 for a part; a 200 would be all of it. */
    private static InputStream range(String url, long from, long to) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(20_000);
        c.setReadTimeout(30_000);
        c.setRequestProperty("Range", "bytes=" + from + "-" + (to - 1));
        c.setRequestProperty("Accept-Encoding", "identity");
        if (c.getResponseCode() != 206) {
            int code = c.getResponseCode();
            c.disconnect();
            throw new IOException("no part of the file (" + code + ")");
        }
        return c.getInputStream();
    }

    private static String sha256(File file) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] buf = new byte[1 << 16];
        try (InputStream in = new FileInputStream(file)) {
            for (int n; (n = in.read(buf)) > 0; ) md.update(buf, 0, n);
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : md.digest()) hex.append(String.format("%02x", b));
        return hex.toString();
    }
}
