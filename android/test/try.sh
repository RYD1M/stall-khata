#!/usr/bin/env bash
# Installs the app on the pretend phone, sets up a stall, adds an item, sells one, starts the voice, and looks for crashes.
set -uo pipefail
mkdir -p shots
app=app.stallkhata
look() { timeout 20 adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; timeout 10 adb shell cat /sdcard/ui.xml 2>/dev/null; }
shot() { adb exec-out screencap -p > "shots/$1.png"; look > "shots/$1.xml"; }
# What went wrong, where anyone can read it: on the page of the run.
say() { echo "::$1 title=$2::$(tr '\n' '~' | sed 's/%/%25/g; s/~/%0A/g' | cut -c1-3500)"; }
words() { look | tr '>' '\n' | grep -oE '(text|content-desc)="[^"]+"' | sort -u | head -40; }
stop() {
  shot stopped
  words | say error "On the screen when it stopped: $1"
  adb logcat -d | grep -E 'AndroidRuntime|chromium|WebView|stallkhata' | grep -vE 'ProfileInstaller|nativeloader' | tail -25 | cut -c1-220 | say error "The phone's log"
  exit 1
}
# Waits until the words are on the screen, then gives the middle of them.
find_words() {
  for _ in $(seq 1 "${2:-12}"); do
    b=$(look | tr '>' '\n' | grep -F "$1" | grep -oE 'bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]"' | tail -1)
    if [ -n "$b" ]; then echo "$b" | grep -oE '[0-9]+' | paste -sd' ' | awk '{print int(($1+$3)/2), int(($2+$4)/2)}'; return 0; fi
    sleep 1
  done
  return 1
}
tap() { local p; p=$(find_words "$1") || stop "$1"; echo "tap $1 at $p"; adb shell input tap $p; sleep 1; }

began=$SECONDS
done_() { echo "$1 after $((SECONDS - began)) s" | say notice "Step"; }
done_ 'The phone is on'
timeout 90 adb install -r StallKhata.apk || { echo 'It could not be installed in time' | say error 'Install'; exit 1; }
done_ 'Installed'
adb shell pm grant $app android.permission.RECORD_AUDIO
adb logcat -c
timeout 40 adb shell am start -W -n $app/.MainActivity | say notice 'Started'
sleep 6; t=$SECONDS; look | wc -c | sed "s/\$/ letters read from the screen in $((SECONDS - t)) s/" | say notice 'Screen'
find_words 'Set up your stall' 15 >/dev/null || stop 'Set up your stall'
shot 1-start
tap '"Start"'
find_words 'Add your items' >/dev/null || stop 'Add your items'
shot 2-items
adb shell input text Tea; adb shell input keyevent 66; sleep 1
adb shell input text 10; adb shell input keyevent 66; sleep 1
adb shell input text 50; sleep 1
shot 3-typed
tap 'Save items'
find_words '50 left' >/dev/null || stop '50 left'
shot 4-menu
tap 'One more Tea'
tap 'Paid ✓'
find_words '49 left' >/dev/null || stop '49 left'
shot 5-sold
tap 'Speak a sale'
sleep 12
shot 6-listening
words | say notice 'After tapping the mic'
adb logcat -d > shots/log.txt
if grep -E 'FATAL EXCEPTION|Uncaught|offline-ai' shots/log.txt | grep -E "$app|chromium|AndroidRuntime"; then stop 'a crash'; fi
adb shell pidof $app || stop 'the app is not running any more'
echo "The pretend phone is happy" | say notice 'Pretend phone'
