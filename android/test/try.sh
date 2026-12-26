#!/usr/bin/env bash
# Installs the app on the pretend phone, sets up a stall, adds an item, starts the voice, and looks for crashes.
set -uo pipefail
mkdir -p shots
app=app.stallkhata
look() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb shell cat /sdcard/ui.xml; }
shot() { adb exec-out screencap -p > "shots/$1.png"; look > "shots/$1.xml"; }
# Waits until the words are on the screen, then gives the middle of them.
find() {
  for _ in $(seq 1 30); do
    b=$(look | tr '>' '\n' | grep -F "$1" | grep -oE 'bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]"' | tail -1)
    if [ -n "$b" ]; then echo "$b" | grep -oE '[0-9]+' | paste -sd' ' | awk '{print int(($1+$3)/2), int(($2+$4)/2)}'; return 0; fi
    sleep 2
  done
  echo "Not on the screen: $1" >&2; return 1
}
tap() { p=$(find "$1") || { shot missing; adb logcat -d | grep -iE 'chromium|stallkhata|AndroidRuntime' | tail -60; exit 1; }; adb shell input tap $p; sleep 2; }

adb install -r StallKhata.apk || exit 1
adb shell pm grant $app android.permission.RECORD_AUDIO
adb logcat -c
adb shell am start -W -n $app/.MainActivity
find 'Set up your stall' >/dev/null || { shot start; adb logcat -d | tail -80; exit 1; }
shot 1-start
tap 'text="Start"'
shot 2-items
adb shell input text Tea; adb shell input keyevent 66; sleep 1
adb shell input text 10; adb shell input keyevent 66; sleep 1
adb shell input text 50; sleep 1
adb shell input keyevent 111; sleep 1 # closes the keyboard
shot 3-typed
tap 'Save items'
find '50 left' >/dev/null || { shot 4-menu; exit 1; }
shot 4-menu
tap 'Speak a sale'
sleep 25
shot 5-listening
adb logcat -d > shots/log.txt
if grep -E "FATAL EXCEPTION|Uncaught|offline-ai" shots/log.txt | grep -E "$app|chromium"; then echo "Something went wrong, see above"; exit 1; fi
adb shell pidof $app || { echo "The app is not running any more"; exit 1; }
echo "The pretend phone is happy"
