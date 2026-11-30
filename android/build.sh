#!/usr/bin/env bash
# Compile l'APK sans Gradle. Usage : ANDROID_HOME=... KS=chemin/keystore KS_PASS=... ./build.sh
set -euo pipefail
cd "$(dirname "$0")"
BT=$ANDROID_HOME/build-tools/34.0.0; JAR=$ANDROID_HOME/platforms/android-34/android.jar; B=build
rm -rf $B; mkdir -p $B/res $B/classes $B/dex $B/gen
$BT/aapt2 compile --dir res -o $B/res/
$BT/aapt2 link -o $B/base.apk -I $JAR --manifest AndroidManifest.xml -A assets --java $B/gen $B/res/*.flat --auto-add-overlay
javac -source 8 -target 8 -encoding UTF-8 -classpath $JAR -d $B/classes $(find src $B/gen -name '*.java') 2>&1 | grep -v "warning: \[options\]" || true
$BT/d8 --min-api 24 --lib $JAR --output $B/dex $(find $B/classes -name '*.class')
cp $B/base.apk $B/unaligned.apk
(cd $B/dex && zip -q ../unaligned.apk classes.dex)
$BT/zipalign -f -p 4 $B/unaligned.apk $B/aligned.apk
$BT/apksigner sign --ks "$KS" --ks-pass "pass:$KS_PASS" --out Ascension.apk $B/aligned.apk
$BT/apksigner verify --print-certs Ascension.apk | head -3
