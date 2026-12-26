# Stall Khata

An offline web app for small stalls: sales, stock, credit (baki / udhaar), expenses, profit, and Excel export.
Plain HTML, CSS and JavaScript. No build step and no outside libraries.

- **Open it in a browser:** https://ryd1m.github.io/stall-khata/ (it can be installed from there and then works without internet)
- **Android app:** [the newest release](https://github.com/RYD1M/stall-khata/releases/latest)

## Run on this computer

    python tools/serve.py

- App: http://localhost:8321/app/
- Tests: http://localhost:8321/tests/

Add `--lan` to open it from a phone on the same Wi-Fi at `http://<this computer's IP>:8321/app/`. That is for looking only:
offline use and home-screen install need an `https` address, so host the `app` folder on any static host.
Records belong to the web address they were entered on. To move them, save the Excel file and restore it at the new address.

## Web and Android

Pushing to `main` on GitHub runs `.github/workflows/publish.yml`: it puts `app` online with GitHub Pages, builds the Android app from the
same files (`android/`), tries it on a pretend phone, and adds `StallKhata.apk` to the releases.

- Once, in the project on GitHub: **Settings → Pages → Source: GitHub Actions**.
- Android updates must always be signed with the same key. It is kept outside this project, and in **Settings → Secrets and variables → Actions**
  as `KEYSTORE_BASE64` and `KEYSTORE_PASSWORD`. Without them the app is built and tried, but not released.
- The Android app has no internet permission. Its voice AI is inside, and uninstalling it removes everything.
- `tests/phone.html` runs the app as it runs inside the Android app.

## Good to know

- Records are stored on the phone (IndexedDB). The Excel file is the backup, through its hidden `AppData` sheet.
- After changing any file in `app`, change `VERSION` in `app/sw.js`, last, once everything works: that is what publishes it. Open copies move over by themselves in a quiet moment,
  and a sale that is being entered comes back. The app says “App updated to version N” once, and Settings shows the version.
- The tests do not load `app.js`, so open the app itself too before publishing.
- Every record has an id, device id and update time, ready for merging several phones.

- The mic needs `https` (or `localhost`). It runs on the device where the browser can, otherwise through Google's or Apple's
  online service, after the user agrees. Everything else works offline. Where voice is unavailable, the keyboard's mic still works.

## Removing it completely

1. In the app: **Settings → Erase… → Erase and remove the app**. This clears its records, offline voice and app copy from the browser.
   (“Erase and start again” only clears the records; the app stays and opens empty.)
2. Close the "keep this window open" window, then delete this folder. Nothing else was installed.

The browser may still remember that the microphone was allowed; that is in the browser's own site settings.

## Offline voice

`python tools/get_voice_ai.py` downloads and checks the files in `app/voice-ai` (68 MB; the largest file is kept in two parts, because free hosts refuse files over 25 MB): the Shruti Bangla + English model
(Apache-2.0) and Microsoft's ONNX Runtime (MIT). Keep the licence files with them. The app works without that folder.

## Files

- `app/js/numbers.js`: number words in English, Bangla, Hindi and Urdu
- `app/js/sound.js`: matches product names across scripts (শার্ট, शर्ट, شرٹ = Shirt), measures how far a misheard name is from a real one
  (“Ek hi ghar banjo”, “এগ্রিকার বন্ধু” = Eggy Garbanzo), and writes English names in Bangla letters
- `app/js/parser.js`: turns a sentence into a draft sale
- `app/js/voice.js`: the mic, using the browser's own speech service. On a computer with offline voice, that one hears the same sound again
  whenever the online one heard something that is not on the menu
- `app/js/offline-voice.js`, `ai-worker.js`, `mic-worklet.js`: the optional offline voice AI
- The mic is for items that are on the menu: with an empty menu it asks for them first, and anything else that is said is asked about, never added by itself
- `app/js/goods.js`: things stalls sell, with their English, Banglish and Bangla names (ডিম = egg). Add a line when one is missing
- `app/js/expected.js`: the words the offline voice leans towards: the menu, numbers, "taka"
- `app/js/report.js`, `tools/serve.py`: "Report wrong words", shown only on `localhost`. It saves what was heard, with the sound,
  in `voice-reports` in this folder. Nothing is sent anywhere; delete that folder at any time
- `app/js/learn.js`: remembers which item misheard words really were, from corrections and from “Say the name” on a product
- `app/js/calc.js`: stock, credit and profit
- `app/js/export.js`, `xlsx.js`: Excel file and restore
- `app/js/store.js`: saving on the phone
- `app/js/app.js`: screens
- `android/`: a small shell that shows `app` on Android; `android/test/try.sh` is what the pretend phone does

## Next stages

1. Merging sales from several phones
