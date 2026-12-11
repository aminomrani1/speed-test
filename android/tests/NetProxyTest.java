package ir.speedtest.app;

public class NetProxyTest {
    static int fail = 0;
    static void eq(String name, String got, String want) {
        boolean ok = (got == null ? want == null : got.equals(want));
        if (!ok) { fail++; }
        System.out.println((ok ? "PASS " : "FAIL ") + name + " -> " + got);
    }
    public static void main(String[] a) {
        eq("proxycheck", NetProxy.target("/__net/https/proxycheck.io/v2/1.2.3.4", "vpn=1&asn=1&risk=1"), "https://proxycheck.io/v2/1.2.3.4?vpn=1&asn=1&risk=1");
        eq("proxycheck ipv6", NetProxy.target("/__net/https/proxycheck.io/v2/2a01%3A4f8%3A1%3A%3A1", "vpn=1"), "https://proxycheck.io/v2/2a01%3A4f8%3A1%3A%3A1?vpn=1");
        eq("mullvad", NetProxy.target("/__net/https/am.i.mullvad.net/json", null), "https://am.i.mullvad.net/json");
        eq("ip-api http", NetProxy.target("/__net/http/ip-api.com/json/2a01:4f8::1", "fields=status,query"), "http://ip-api.com/json/2a01:4f8::1?fields=status,query");
        eq("ip-api https refused", NetProxy.target("/__net/https/ip-api.com/json/1.1.1.1", null), null);
        eq("mullvad http refused", NetProxy.target("/__net/http/am.i.mullvad.net/json", null), null);
        eq("other host refused", NetProxy.target("/__net/https/evil.example/x", null), null);
        eq("userinfo trick", NetProxy.target("/__net/https/proxycheck.io@evil.example/x", null), null);
        eq("suffix host", NetProxy.target("/__net/https/proxycheck.io.evil.example/x", null), null);
        eq("at in path", NetProxy.target("/__net/https/proxycheck.io/v2/a@b", null), null);
        eq("space in query", NetProxy.target("/__net/https/proxycheck.io/v2/x", "a b"), null);
        eq("backslash", NetProxy.target("/__net/https/proxycheck.io/v2\\x", null), null);
        eq("no prefix", NetProxy.target("/index.html", null), null);
        eq("empty scheme", NetProxy.target("/__net//proxycheck.io/x", null), null);
        eq("null path", NetProxy.target(null, null), null);
        eq("host only", NetProxy.target("/__net/https/proxycheck.io", null), "https://proxycheck.io/");
        System.out.println(fail == 0 ? "ALL PASS" : fail + " FAILED");
        System.exit(fail == 0 ? 0 : 1);
    }
}
