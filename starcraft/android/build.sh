#!/bin/sh
# Arma el APK de StarCraft TMG sin Gradle. Uso: sh starcraft/android/build.sh [salida.apk]
set -eu
. /home/jdiaz/herramientas-android/entorno.sh
BT=$ANDROID_HOME/build-tools/37.0.0
JAR=$ANDROID_HOME/platforms/android-36/android.jar
AQUI=$(cd "$(dirname "$0")" && pwd)
APP=$(dirname "$AQUI")
OUT=${1:-$AQUI/build/starcraft-tmg.apk}
B=$AQUI/build
rm -rf "$B/tmp" && mkdir -p "$B/tmp/res/mipmap" "$B/tmp/assets/www" "$B/tmp/classes" "$B/tmp/dex"
cp "$APP/img/icono-192.png" "$B/tmp/res/mipmap/icono.png"
(cd "$APP" && tar cf - --exclude=android --exclude=tests --exclude=qa --exclude=docs .) | tar xf - -C "$B/tmp/assets/www"
"$BT/aapt2" compile --dir "$B/tmp/res" -o "$B/tmp/res.zip"
"$BT/aapt2" link -o "$B/tmp/base.apk" -I "$JAR" --manifest "$AQUI/AndroidManifest.xml" -A "$B/tmp/assets" "$B/tmp/res.zip"
javac --release 17 -classpath "$JAR" -d "$B/tmp/classes" $(find "$AQUI/src" -name '*.java')
"$BT/d8" --release --lib "$JAR" --min-api 24 --output "$B/tmp/dex" $(find "$B/tmp/classes" -name '*.class')
(cd "$B/tmp/dex" && zip -q "$B/tmp/base.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$B/tmp/base.apk" "$B/tmp/aligned.apk"
"$BT/apksigner" sign --ks "$HOME/.android/debug.keystore" --ks-pass pass:android --out "$OUT" "$B/tmp/aligned.apk"
rm -rf "$B/tmp"
echo "$OUT"
