# Stall Khata

A sales notebook for small stalls. Say or tap a sale, and it is counted, totalled and saved, with or without internet.

**[Open the web app](https://ryd1m.github.io/stall-khata/)**

It runs in the browser and can be installed on a phone or computer from there.

## Features

- **Voice entry in Bangla and English.** For example: “দুইটা চা, একটা বার্গার ১২০ টাকা, রহিম বাকি”.
- **Tap to sell**, with live stock on every item.
- **Baki (credit)** for each customer, including part payments.
- **Expenses and profit** by day, week or month.
- **Flexible prices:** fixed, negotiable, or asked each time.
- **Excel export**, which also serves as backup and restore.
- **Offline speech recognition** that runs on the device.

## Getting started

1. Add the items you sell, with their prices.
2. Tap the microphone and say the sale, or tap the items.
3. Check the total and save.

Save the Excel file regularly. It is the only backup of your records.

## Privacy

There is no account and no server. Records stay on the device. Offline voice is processed on the device; the web version can also use the browser's own online speech service, if you choose it.

## Development

The app is plain HTML, CSS and JavaScript with no build step. Running it locally needs only Python 3:

```sh
python tools/serve.py
```

| Address | |
|---|---|
| `http://localhost:8321/app/` | The app |
| `http://localhost:8321/tests/` | The tests |

| Folder | Contents |
|---|---|
| `app/` | The web app |
| `android/` | The Android app, built from the same files |
| `tests/` | Automated tests |
| `tools/` | Development server and asset scripts |

Every push to `main` updates the web app on GitHub Pages, and builds and tests the Android app with GitHub Actions.

## Credits

- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT)
- Shruti speech model by Udgam Labs (Apache-2.0)

Their licence texts are in `app/voice-ai/`.
