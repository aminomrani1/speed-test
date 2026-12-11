#!/usr/bin/env bash
# ساخت speed-test-android.apk بدون Gradle (فقط aapt + javac + dx + zipalign + apksigner)
#   Ubuntu/Debian:  apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 openjdk-21-jdk-headless
#   و یک android.jar جدیدتر (۳۴) برای aapt/javac:  ANDROID_JAR=/مسیر/android-34.jar
# استفاده:  ./build.sh [مسیر speed-test.html]   (پیش‌فرض: ../speed-test.html)
set -euo pipefail
cd "$(dirname "$0")"
SRC_HTML="${1:-../speed-test.html}"
ANDROID_JAR="${ANDROID_JAR:-/tmp/android-34.jar}"
if [ ! -f "$ANDROID_JAR" ]; then   # android.jar شمارهٔ ۳۴ (حدود ۲۶ مگابایت) از مخزن عمومی Sable/android-platforms
  curl -fsSL -o "$ANDROID_JAR" https://raw.githubusercontent.com/Sable/android-platforms/master/android-34/android.jar
fi
DX="${DX:-/usr/lib/android-sdk/build-tools/debian/dx}"
OUT=build; rm -rf "$OUT"; mkdir -p "$OUT/gen" "$OUT/classes"

python3 tools/make_android_html.py "$SRC_HTML" app/assets/index.html
python3 tools/make_icons.py tools/speed-test.ico app/res

aapt package -f -M app/AndroidManifest.xml -S app/res -A app/assets -I "$ANDROID_JAR" \
     -J "$OUT/gen" -F "$OUT/base.apk" --min-sdk-version 24 --target-sdk-version 34 \
     --version-code 1 --version-name 1.0

javac --release 8 -Xlint:-options -cp "$ANDROID_JAR" -d "$OUT/classes" \
      $(find app/java "$OUT/gen" -name '*.java')
"$DX" --dex --min-sdk-version=24 --output="$OUT/classes.dex" "$OUT/classes"
( cd "$OUT" && aapt add -f base.apk classes.dex >/dev/null )
zipalign -f 4 "$OUT/base.apk" "$OUT/aligned.apk"

KS=signing/speed-test.keystore
if [ ! -f "$KS" ]; then
  keytool -genkeypair -keystore "$KS" -alias speedtest -keyalg RSA -keysize 2048 -validity 36500 \
          -storepass android -keypass android -dname "CN=Speed Test, O=Personal, C=IR" >/dev/null 2>&1
fi
apksigner sign --ks "$KS" --ks-key-alias speedtest --ks-pass pass:android --key-pass pass:android \
         --out "$OUT/speed-test-android.apk" "$OUT/aligned.apk"
apksigner verify --verbose "$OUT/speed-test-android.apk" | head -5
ls -l "$OUT/speed-test-android.apk"
