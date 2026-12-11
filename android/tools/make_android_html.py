#!/usr/bin/env python3
"""speed-test.html  ->  app/assets/index.html  (نسخهٔ تطبیق‌داده‌شده برای اندروید)

هر بار که speed-test.html عوض شد، همین اسکریپت دوباره اجرا می‌شود (build.sh خودش صدا می‌زند).
هر جایگزینی باید دقیقاً یک بار پیدا شود؛ اگر صفحهٔ اصلی عوض شده و لنگر پیدا نشد، با خطا می‌ایستد
(به‌جای اینکه بی‌صدا نسخهٔ خراب بسازد).

استفاده:  python3 make_android_html.py <speed-test.html> <خروجی index.html>
"""
import sys

if len(sys.argv) != 3:
    sys.exit(__doc__)
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()


def sub(old, new, label):
    global s
    n = s.count(old)
    if n != 1:
        sys.exit(f'خطا: لنگر «{label}» {n} بار پیدا شد (باید دقیقاً ۱ بار باشد).')
    s = s.replace(old, new)


# ۱) پیش‌درآمد: پرچم اندروید + مسیر پراکسی بومی (فقط برای ۳ میزبان) + مخفی‌کردن بخش‌های مخصوص دسکتاپ
PRELUDE = r'''<meta charset="utf-8">
<script>
/* --- فقط نسخهٔ اندروید --- */
(function () {
  window.ANDROID_APP = true;
  // این میزبان‌ها CORS نمی‌دهند (Mullvad، proxycheck) یا فقط HTTP دارند (ip-api.com)؛ برنامه آن‌ها را بومی می‌فرستد.
  // فهرست سفید همین‌جا و در NetProxy.java هست؛ تست سرعت، DoH و بقیهٔ سرویس‌ها مستقیم می‌روند.
  var NET = { 'am.i.mullvad.net': 1, 'proxycheck.io': 1, 'ip-api.com': 1 };
  var f = window.fetch.bind(window);
  window.fetch = function (input, init) {
    try {
      if (typeof input === 'string' && (!init || !init.method || String(init.method).toUpperCase() === 'GET')) {
        var u = new URL(input, location.href);
        if ((u.protocol === 'https:' || u.protocol === 'http:') && NET[u.host] === 1) {
          return f('/__net/' + u.protocol.slice(0, -1) + '/' + u.host + u.pathname + u.search, init);
        }
      }
    } catch (e) {}
    return f(input, init);
  };
})();
</script>
<style id="android-overrides">
/* دکمه‌های ۱ ۲ ۳ و ردیف ۲ (شورتکات/آیکون/Chrome) فقط برای دسکتاپ ویندوزند */
nav.jump,.ipc-extras{display:none!important}
</style>'''
sub('<meta charset="utf-8">', PRELUDE, 'meta charset')

# ۲) تشخیص پلتفرم: «android» جدا از «mobile»
sub("""  const u = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod/i.test(u)) return 'mobile';""",
    """  const u = navigator.userAgent || '';
  if (window.ANDROID_APP === true) return 'android';
  if (/Android|iPhone|iPad|iPod/i.test(u)) return 'mobile';""", 'PLATFORM')

# ۳) کادر هم‌ساعت‌سازی: اندروید اجازهٔ تغییر تایم‌زون به برنامه نمی‌دهد ⇒ دکمهٔ «باز کردن تنظیمات تاریخ و ساعت»
sub("""  } else {
    if (!SAFE_IANA.test(SYNC.tz)) return;""",
    """  } else if (PLATFORM === 'android') {
    cmd.hidden = false; cmd.textContent = 'باز کردن تنظیمات تاریخ و ساعت';
    help.innerHTML = `اندروید به برنامه‌ها اجازهٔ عوض‌کردن منطقهٔ زمانی را نمی‌دهد. دکمه را بزن، «منطقهٔ زمانی خودکار» را خاموش کن و ${ltr(SYNC.tz)} (یا شهری با همین ساعت) را انتخاب کن.`;
  } else {
    if (!SAFE_IANA.test(SYNC.tz)) return;""", 'renderSync else')

sub("""$('tz-cmd').addEventListener('click', () => { if (SYNC.cmd) copyText($('tz-cmd'), SYNC.cmd); });""",
    """$('tz-cmd').addEventListener('click', () => {
  if (PLATFORM === 'android') { try { window.Android.openDateSettings(); } catch (e) {} return; }
  if (SYNC.cmd) copyText($('tz-cmd'), SYNC.cmd);
});""", 'tz-cmd click')

open(dst, 'w', encoding='utf-8').write(s)
print(f'OK  {src} ({len(open(src, encoding="utf-8").read())}) -> {dst} ({len(s)})')
