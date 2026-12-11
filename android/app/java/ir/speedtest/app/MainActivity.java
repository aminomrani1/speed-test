package ir.speedtest.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.WindowManager;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;

/**
 * همان speed-test.html (کپی تطبیق‌داده‌شده در assets/index.html) داخل یک WebView.
 *
 * صفحه از آدرس مجازی https://appassets.androidplatform.net/index.html سرو می‌شود (بدون شبکه؛ از assets)،
 * پس به‌جای file:// یک origin واقعی دارد (localStorage، clipboard، WebRTC مثل Chrome).
 * هیچ صفحهٔ بیرونی داخل WebView باز نمی‌شود: لینک‌های بیرونی به مرورگر سیستم می‌روند.
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String HOME = "https://" + HOST + "/index.html";

    private WebView web;
    private String userAgent = "";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // تست سرعت/بررسی IP چند ثانیه تا چند ده ثانیه طول می‌کشد؛ خاموش‌شدن صفحه آن را خراب می‌کند.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.setBackgroundColor(0xFFFAF2EC); // همان --paper
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        userAgent = s.getUserAgentString();

        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new Client());
        web.loadUrl(HOME);
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.removeJavascriptInterface("Android");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    /** فقط همین دو تابع از صفحه صدا زده می‌شوند. */
    private final class Bridge {
        @JavascriptInterface
        public boolean openDateSettings() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try {
                        startActivity(new Intent(Settings.ACTION_DATE_SETTINGS));
                    } catch (Exception e) {
                        try { startActivity(new Intent(Settings.ACTION_SETTINGS)); } catch (Exception ignored) {}
                    }
                }
            });
            return true;
        }

        @JavascriptInterface
        public String version() {
            return "1.0";
        }
    }

    private final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (!HOST.equalsIgnoreCase(u.getHost())) return null; // بقیهٔ میزبان‌ها: شبکهٔ معمولی (تست سرعت، DoH، سرویس‌های IP)
            String path = u.getEncodedPath();
            if (path == null) path = "/";
            if (path.startsWith(NetProxy.PREFIX)) return proxy(req);
            if (path.equals("/") || path.equals("/index.html")) return asset("index.html", "text/html");
            return plain(404, "Not Found", "not found");
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (HOST.equalsIgnoreCase(u.getHost())) return false;
            String sc = u.getScheme();
            if ("http".equals(sc) || "https".equals(sc)) {
                try {
                    Intent i = new Intent(Intent.ACTION_VIEW, u);
                    i.addCategory(Intent.CATEGORY_BROWSABLE);
                    startActivity(i);
                } catch (Exception ignored) {}
            }
            return true; // هیچ‌چیز بیرونی داخل WebView بار نمی‌شود (tzsync:// و بقیهٔ پروتکل‌ها هم نادیده‌اند)
        }
    }

    private WebResourceResponse asset(String name, String mime) {
        try {
            InputStream in = getAssets().open(name);
            return new WebResourceResponse(mime, "utf-8", 200, "OK", noStore(), in);
        } catch (IOException e) {
            return plain(404, "Not Found", "not found");
        }
    }

    /** GET سادهٔ بومی برای فهرست سفید NetProxy؛ پاسخ هم‌مبدأ است پس نه CORS لازم است نه mixed content. */
    private WebResourceResponse proxy(WebResourceRequest req) {
        if (!"GET".equalsIgnoreCase(req.getMethod())) return plain(405, "Method Not Allowed", "{\"error\":\"method\"}");
        Uri u = req.getUrl();
        String target = NetProxy.target(u.getEncodedPath(), u.getEncodedQuery());
        if (target == null) return plain(403, "Forbidden", "{\"error\":\"host\"}");
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(target).openConnection();
            c.setRequestMethod("GET");
            c.setInstanceFollowRedirects(false); // تغییر مسیر می‌تواند از فهرست سفید بیرون ببرد
            c.setConnectTimeout(6000);
            c.setReadTimeout(8000);
            c.setRequestProperty("User-Agent", userAgent);
            c.setRequestProperty("Accept", "application/json");
            int code = c.getResponseCode();
            InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
            byte[] body = readLimited(in, 256 * 1024);
            if (code < 100 || code > 599 || (code >= 300 && code < 400)) code = 502;
            return new WebResourceResponse("application/json", "utf-8", code, reason(code), noStore(), new ByteArrayInputStream(body));
        } catch (Exception e) {
            return plain(502, "Bad Gateway", "{\"error\":\"native fetch failed\"}");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static byte[] readLimited(InputStream in, int max) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        if (in == null) return out.toByteArray();
        try {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) {
                if (out.size() + n > max) throw new IOException("too large");
                out.write(buf, 0, n);
            }
        } finally {
            try { in.close(); } catch (IOException ignored) {}
        }
        return out.toByteArray();
    }

    private static Map<String, String> noStore() {
        Map<String, String> h = new HashMap<String, String>();
        h.put("Cache-Control", "no-store");
        return h;
    }

    private static WebResourceResponse plain(int code, String reason, String body) {
        byte[] b;
        try { b = body.getBytes("UTF-8"); } catch (Exception e) { b = new byte[0]; }
        return new WebResourceResponse("application/json", "utf-8", code, reason, noStore(), new ByteArrayInputStream(b));
    }

    private static String reason(int code) {
        switch (code) {
            case 200: return "OK";
            case 204: return "No Content";
            case 400: return "Bad Request";
            case 403: return "Forbidden";
            case 404: return "Not Found";
            case 429: return "Too Many Requests";
            case 500: return "Internal Server Error";
            case 502: return "Bad Gateway";
            case 503: return "Service Unavailable";
            default:  return "Status " + code;
        }
    }
}
