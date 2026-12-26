"""Downloads the offline voice AI into app/voice-ai (about 68 MB). Run: python tools/get_voice_ai.py
Everything stays in that folder: nothing is installed on the computer. Delete the folder to remove it."""
import base64, hashlib, io, json, pathlib, tarfile, urllib.request

OUT = pathlib.Path(__file__).resolve().parent.parent / "app" / "voice-ai"
MODEL = "https://huggingface.co/udgamlabs/Shruti-ONNX/resolve/a15d53d46583a36213432797e4f5318d9f552437/"
ORT, SHRUTI = "1.31.1", "0.2.0"


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "curl/8"}), timeout=300) as r:
        return r.read()


def put(name, data):
    path = OUT / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    print(f"{len(data) / 1e6:7.2f} MB  {name}", flush=True)


manifest = json.loads(get(MODEL + "MANIFEST.json"))
for f in ("frontend.onnx", "encoder.onnx", "decoder.onnx", "shruti.json"):
    data = get(MODEL + "bn/onnx-int8/" + f)
    if hashlib.sha256(data).hexdigest() != manifest["bn/onnx-int8/" + f]["sha256"]:
        raise SystemExit(f"{f} did not match its published checksum. Nothing was kept.")
    if f == "decoder.onnx":  # in two parts, because free hosts refuse files over 25 MB; the app joins them
        put("bn/" + f + ".1", data[: len(data) // 2])
        put("bn/" + f + ".2", data[len(data) // 2 :])
    else:
        put("bn/" + f, data)
for f in ("LICENSE", "NOTICE"):
    put("shruti-" + f + ".txt", get(MODEL + f))

listing = json.loads(get(f"https://data.jsdelivr.com/v1/packages/npm/onnxruntime-web@{ORT}?structure=flat"))
hashes = {f["name"]: f["hash"] for f in listing["files"]}
for f in ("ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"):
    data = get(f"https://cdn.jsdelivr.net/npm/onnxruntime-web@{ORT}/dist/{f}")
    if base64.b64encode(hashlib.sha256(data).digest()).decode() != hashes["/dist/" + f]:
        raise SystemExit(f"{f} did not match its published checksum.")
    put(f, data)
put("onnxruntime-LICENSE.txt", get(f"https://raw.githubusercontent.com/microsoft/onnxruntime/v{ORT}/LICENSE"))

info = json.loads(get(f"https://registry.npmjs.org/shruti-onnx/{SHRUTI}"))["dist"]
tgz = get(info["tarball"])
if "sha512-" + base64.b64encode(hashlib.sha512(tgz).digest()).decode() != info["integrity"]:
    raise SystemExit("shruti-onnx did not match its published checksum.")
with tarfile.open(fileobj=io.BytesIO(tgz)) as t:
    for m in t.getmembers():
        if m.isfile() and m.name.endswith((".js", ".mjs")):
            put("shruti-onnx.mjs" if m.name.count("/") == 1 else pathlib.PurePosixPath(m.name).name, t.extractfile(m).read())
