package app.stallkhata;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/** Shows the web app from the files inside this app. It has no internet permission, so everything stays on the phone. */
public class MainActivity extends Activity {
    // The address Google keeps free for files inside an app. It counts as secure, which the microphone needs.
    static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html";
    static final int MIC = 1, OPEN = 2, SAVE = 3;
    static final Map<String, String> TYPES = new HashMap<>();
    static {
        TYPES.put("html", "text/html"); TYPES.put("js", "text/javascript"); TYPES.put("mjs", "text/javascript"); TYPES.put("css", "text/css");
        TYPES.put("json", "application/json"); TYPES.put("webmanifest", "application/manifest+json"); TYPES.put("wasm", "application/wasm");
        TYPES.put("png", "image/png"); TYPES.put("txt", "text/plain");
    }

    private WebView web;
    private PermissionRequest asking;
    private ValueCallback<Uri[]> choosing;
    private byte[] saving;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.parseColor("#9B1C2E"));
        frame.addView(web);
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 30) {
            // Newer phones draw behind the bars and the keyboard; keep the app between them.
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((View v, WindowInsets in) -> {
                Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(Math.min(130, Math.round(100 * getResources().getConfiguration().fontScale)));
        web.addJavascriptInterface(new Phone(), "StallPhone");
        web.setWebViewClient(new Files());
        web.setWebChromeClient(new Asks());
        web.loadUrl(HOME);
    }

    /** Back closes a window in the app first, then goes to the first page, then leaves. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("!!globalThis.stallBack?.()", done -> {
            if ("true".equals(done)) return;
            if (web.canGoBack()) web.goBack(); else moveTaskToBack(true);
        });
    }

    /** Answers every request from the files inside the app. */
    private class Files extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!HOST.equals(url.getHost())) return answer(403, "text/plain", new ByteArrayInputStream(new byte[0]));
            String path = url.getPath() == null || url.getPath().equals("/") ? "index.html" : url.getPath().substring(1);
            String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
            try {
                return answer(200, type == null ? "application/octet-stream" : type, getAssets().open(path));
            } catch (IOException e) {
                return answer(404, "text/plain", new ByteArrayInputStream(new byte[0]));
            }
        }
        private WebResourceResponse answer(int code, String type, InputStream body) {
            boolean text = type.startsWith("text/") || type.endsWith("json");
            return new WebResourceResponse(type, text ? "utf-8" : null, code, code == 200 ? "OK" : "Not here", Collections.singletonMap("Cache-Control", "no-cache"), body);
        }
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return !HOST.equals(request.getUrl().getHost()); }
        /** The phone needed the memory. Start again; the sale being entered comes back by itself. */
        @Override
        public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) { recreate(); return true; }
    }

    private class Asks extends WebChromeClient {
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            boolean mic = HOST.equals(request.getOrigin().getHost()) && java.util.Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE);
            if (!mic) { request.deny(); return; }
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) { allow(request); return; }
            if (asking != null) asking.deny();
            asking = request;
            requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, MIC);
        }
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> answer, FileChooserParams params) {
            if (choosing != null) choosing.onReceiveValue(null);
            choosing = answer;
            // Any file can be picked: many phones do not know the type of an Excel file. The app checks it.
            Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            try { startActivityForResult(pick, OPEN); } catch (RuntimeException e) { choosing = null; return false; }
            return true;
        }
    }
    private static void allow(PermissionRequest request) { request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE }); }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code != MIC || asking == null) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) allow(asking); else asking.deny();
        asking = null;
    }

    /** What the web app can ask of the phone. */
    private class Phone {
        /** Asks where to keep the Excel file, then writes it there. */
        @JavascriptInterface
        public void save(String name, String type, String base64) {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(() -> {
                saving = bytes;
                Intent where = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name);
                try { startActivityForResult(where, SAVE); } catch (RuntimeException e) { saved(false); }
            });
        }
    }
    private void saved(boolean ok) { saving = null; web.evaluateJavascript("globalThis.stallSaved?.(" + ok + ")", null); }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        Uri file = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == OPEN && choosing != null) {
            choosing.onReceiveValue(file == null ? null : new Uri[] { file });
            choosing = null;
        }
        if (code == SAVE && saving != null) {
            boolean ok = false;
            if (file != null) try (OutputStream out = getContentResolver().openOutputStream(file, "wt")) { out.write(saving); ok = true; } catch (IOException | RuntimeException e) { ok = false; }
            saved(ok);
        }
    }

    @Override
    protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
