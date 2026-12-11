# نسخهٔ اندروید speed-test

یک اپ کوچک (پکیج `ir.speedtest.app`، Java، بدون هیچ کتابخانهٔ خارجی؛ ≈ ۲۷۰ KB) که **همین `speed-test.html`** را داخل یک WebView آفلاین اجرا می‌کند. منطق صفحه (تست سرعت، IP، بررسی «IP من تمیز است؟»، ساعت زنده) دست‌نخورده است؛ فقط یک کپی تطبیق‌داده‌شده با `tools/make_android_html.py` ساخته می‌شود.

- حداقل اندروید ۷ (API 24)، هدف API 34. مجوزها: `INTERNET` و `ACCESS_NETWORK_STATE`.
- خروجی: `build/speed-test-android.apk` (امضاشده با `signing/speed-test.keystore`؛ **این فایل را نگه دار** وگرنه نسخه‌های بعدی روی نسخهٔ نصب‌شده نصب نمی‌شوند).

## نصب
۱. فایل APK را به گوشی بفرست (کابل، تلگرام، …). ۲. بازش کن؛ اگر خواست، «نصب از این منبع» را برای همان برنامه (فایل‌منیجر/تلگرام) روشن کن. ۳. اگر Play Protect هشدار «برنامهٔ ناشناس» داد، «Install anyway». اپ خودش اینترنت می‌خواهد و بس.

## فرق با نسخهٔ ویندوز
| | ویندوز/Chrome | اندروید |
|---|---|---|
| هم‌ساعت‌کردن تایم‌زون | `tz_sync.py` با یک کلیک | اندروید به برنامه‌ها اجازه نمی‌دهد ⇒ دکمهٔ «باز کردن تنظیمات تاریخ و ساعت» (و راهنما با نام منطقهٔ IP) |
| بخش‌های نصب/دانلود `tz_sync.py`، شورتکات، آیکون، Chrome location | هست | نیست (ردیف ۲ و دکمه‌های ۱ ۲ ۳ مخفی‌اند) |
| Mullvad / proxycheck / ip-api.com | از `file://` گاهی «Failed to fetch» | برنامه این سه را **بومی** می‌فرستد (بدون CORS و mixed-content) |
| صفحه خاموش شود؟ | — | روشن می‌ماند تا تست قطع نشود |

## ساخت دوباره
```bash
# یک‌بار (Ubuntu/Debian):
sudo apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 openjdk-21-jdk-headless
./build.sh            # speed-test.html را از ../ می‌خواند؛ android.jar ۳۴ را خودش می‌گیرد
```
هر بار که `speed-test.html` عوض شد فقط `./build.sh` را بزن. اگر یکی از لنگرهای `make_android_html.py` در HTML اصلی پیدا نشود، با خطا می‌ایستد (نسخهٔ خراب نمی‌سازد). Gradle/Android Studio لازم نیست؛ ساختار `app/` فعلاً فقط با `build.sh` ساخته و تست شده است.

## معماری
- `MainActivity` صفحه را از `assets/index.html` و با آدرس مجازی `https://appassets.androidplatform.net/index.html` (با `shouldInterceptRequest`) سرو می‌کند؛ پس origin واقعی https دارد (به‌جای `file://` با origin `null`).
- لینک بیرونی (`http/https`) به مرورگر سیستم می‌رود؛ هیچ صفحهٔ بیرونی داخل WebView باز نمی‌شود. `tzsync://` و بقیهٔ پروتکل‌ها نادیده‌اند.
- پراکسی بومی `/__net/<scheme>/<host>/…`: فقط GET و فقط `https://am.i.mullvad.net`، `https://proxycheck.io`، `http://ip-api.com` (فهرست سفید در `NetProxy.java` و در پیش‌درآمد JS). ریدایرکت دنبال نمی‌شود، پاسخ ≤ ۲۵۶KB، مهلت ۶+۸ ثانیه. تست سرعت، DoH، ipinfo/ipwho/… مستقیم می‌روند (اندازه‌گیری سرعت نباید از پراکسی رد شود).
- پل جاوااسکریپت: فقط `Android.openDateSettings()` و `Android.version()`.
- `cleartext` فقط برای `ip-api.com` (`network_security_config.xml`).

## تست‌ها
- `python3 tests/test_android_html.py`: Chromium headless با UA اندروید و پل جعلی؛ ۱۷ بررسی (کادر هم‌ساعت‌سازی، دکمهٔ تنظیمات، مخفی‌شدن بخش‌های ویندوزی، اینکه سه سرویس از `/__net/` رفتند و مستقیم نرفتند، نبودن خطای JS و اسکرول افقی). اسکرین‌شات‌ها در `tests/out/`.
- `NetProxyTest`: ۱۶ حالت فهرست سفید (میزبان تقلبی، `@`، پروتکل اشتباه، …):  
  `javac --release 8 -d /tmp/nt app/java/ir/speedtest/app/NetProxy.java tests/NetProxyTest.java && java -cp /tmp/nt ir.speedtest.app.NetProxyTest`

## تأییدنشده (روی دستگاه واقعی اجرا نشده)
- **خود APK روی گوشی/شبیه‌ساز اجرا نشده** (در sandbox شبیه‌ساز نیست)؛ فقط ساخته، امضا و با `aapt`/`apksigner verify` بررسی شد. بخش جاوا (`MainActivity`) فقط کامپایل شده، رفتارش تست‌شده نیست.
- اینکه پراکسی بومی Mullvad/proxycheck را واقعاً به جواب برساند: مشخص نیست علت «Failed to fetch» در Chrome خودِ CORS بوده یا افزونه/بلاک شبکه؛ اگر سرویس خودش درخواست را رد کند، اپ هم «بدون جواب» نشان می‌دهد.
- تست سرعت واقعی و نشت WebRTC روی شبکهٔ گوشی؛ هر بار تست سرعت ≈ ۲۵MB × چند اتصال دانلود می‌کند (روی دیتای سیم‌کارت حواست باشد).
