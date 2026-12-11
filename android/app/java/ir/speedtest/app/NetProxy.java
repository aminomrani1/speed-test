package ir.speedtest.app;

/**
 * نگاشت مسیر /__net/<scheme>/<host>/<path>?<query> به آدرس واقعی، فقط برای فهرست سفید کوچک زیر.
 * تابع خالص است (بدون وابستگی به اندروید) تا جدا تست شود.
 *
 * چرا؟ از صفحهٔ https مجازی، (۱) سرویس‌هایی که CORS نمی‌دهند (Mullvad، proxycheck) «Failed to fetch» می‌دهند
 * و (۲) http://ip-api.com به‌خاطر mixed content مسدود می‌شود. این درخواست‌ها را برنامه خودش (بدون CORS) می‌فرستد.
 * تست سرعت و DoH و بقیهٔ سرویس‌ها از این مسیر رد نمی‌شوند.
 */
final class NetProxy {
    static final String PREFIX = "/__net/";

    // میزبان → پروتکل مجاز
    private static final String[][] ALLOW = {
        {"am.i.mullvad.net", "https"},
        {"proxycheck.io", "https"},
        {"ip-api.com", "http"},
    };

    private NetProxy() {}

    /** آدرس واقعی، یا null اگر مجاز نیست. ورودی‌ها encoded هستند (Uri.getEncodedPath/getEncodedQuery). */
    static String target(String encodedPath, String encodedQuery) {
        if (encodedPath == null || !encodedPath.startsWith(PREFIX)) return null;
        String rest = encodedPath.substring(PREFIX.length());
        int a = rest.indexOf('/');
        if (a <= 0) return null;
        String scheme = rest.substring(0, a);
        rest = rest.substring(a + 1);
        int b = rest.indexOf('/');
        String host = b < 0 ? rest : rest.substring(0, b);
        String path = b < 0 ? "/" : rest.substring(b);
        boolean ok = false;
        for (int i = 0; i < ALLOW.length; i++) {
            if (ALLOW[i][0].equals(host) && ALLOW[i][1].equals(scheme)) { ok = true; break; }
        }
        if (!ok) return null;
        if (!safe(path) || (encodedQuery != null && !safe(encodedQuery))) return null;
        String q = (encodedQuery == null || encodedQuery.length() == 0) ? "" : "?" + encodedQuery;
        return scheme + "://" + host + path + q;
    }

    // فقط نویسه‌های چاپی ASCII؛ بدون فاصله/کنترل/بک‌اسلش و بدون «@» (جلوگیری از تغییر میزبان)
    private static boolean safe(String s) {
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c <= 0x20 || c >= 0x7f || c == '\\' || c == '@') return false;
        }
        return true;
    }
}
