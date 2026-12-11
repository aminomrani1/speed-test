# تست سرعت اینترنت و بررسی تمیزی IP

یک صفحهٔ **تک‌فایلی** فارسی و راست‌به‌چپ برای تست سرعت اینترنت و بررسی کیفیت IP — بدون نیاز به نصب یا سرور؛ کافی است `speed-test.html` را در مرورگر باز کنید.

*A single-file, Persian (RTL) internet speed test and IP-quality checker. No install, no server — just open `speed-test.html` in your browser. English summary below.*

## امکانات

- **تست سرعت** با سرورهای Cloudflare: دانلود، آپلود، پینگ و جیتر
- **اطلاعات IP و موقعیت** به‌همراه ساعت زندهٔ منطقهٔ زمانی IP و ساعت UTC
- **«IP من تمیز است؟»** — بررسی کاملاً خودکار با چند منبع بدون نیاز به کلید API:
  - نوع اتصال (خانگی / موبایل / دیتاسنتر)
  - نشانه‌های VPN، پروکسی و Tor
  - امتیاز ریسک و سوءاستفاده (fraud/abuse score)
  - حضور در لیست‌های سیاه (DNSBL و Mullvad)
  - نشت WebRTC
  - تطابق منطقهٔ زمانی سیستم با IP
  - برآورد ریسک نهایی، نشانهٔ اعتماد به نتیجه و پیشنهادهای بهبود
  - با تغییر IP (مثلاً روشن/خاموش کردن VPN) بررسی به‌صورت خودکار تکرار می‌شود
- **هم‌ساعت‌سازی تایم‌زون ویندوز با IP** با یک کلیک، به کمک اسکریپت همراه `tz_sync.py`
- **نسخهٔ اندروید** در پوشهٔ `android/` (WebView بومی + پروکسی شبکه)

## اجرا

1. فایل `speed-test.html` را دانلود و در Chrome باز کنید (از روی دیسک، `file://` هم کار می‌کند).
2. برای هم‌ساعت‌سازی تایم‌زون در ویندوز، از داخل خود صفحه `tz_sync.py` را دانلود و طبق راهنمای صفحه نصب کنید (نیازمند Python 3).
3. نسخهٔ اندروید: فایل APK را از بخش **Releases** همین مخزن دانلود کنید، یا از سورس در پوشهٔ `android/` بسازید.

## ساختار پروژه

| مسیر | توضیح |
|---|---|
| `speed-test.html` | خروجی اصلی — همه‌چیز (CSS، JS، فونت شبنم، آیکون‌ها) داخل یک فایل |
| `tz_sync.py` | اسکریپت ویندوز برای هم‌ساعت‌سازی تایم‌زون سیستم با IP |
| `android/` | اپ اندروید (Java + WebView) و ابزار ساخت |
| `tests/` | تست‌های Node و Python |

## English summary

**speed-test** is a self-contained Persian (RTL) web page that measures internet speed (download/upload/ping/jitter via Cloudflare), shows IP and geolocation info with a live IP-timezone clock, and automatically audits IP quality — connection type, VPN/proxy/Tor flags, fraud score, DNSBL blacklists, WebRTC leaks, and timezone mismatch — combining multiple keyless sources into a risk verdict with a confidence indicator. A companion Python script (`tz_sync.py`, Windows) syncs the system timezone to the IP's timezone in one click, and an Android WebView build lives in `android/`.

## مجوز

MIT — آزاد برای استفاده و تغییر.
