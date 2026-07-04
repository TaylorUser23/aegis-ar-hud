# AEGIS AR HUD

A camera-overlay AR HUD: live object detection (TensorFlow.js + COCO-SSD),
a functional inventory system (hotbar, radial menu, panels), and a data log
fed by two real tools — a camera capture module and a voice-memo recorder.

## File structure

```
aegis-ar-hud/
├── index.html          # markup, links to css/style.css and js/app.js
├── css/
│   └── style.css        # all styling
├── js/
│   └── app.js            # all interaction logic (inventory, detection, camera, log)
├── server.js             # zero-dependency Node static server (HTTP, or HTTPS if certs exist)
├── generate-cert.sh       # makes a self-signed cert for HTTPS local testing
├── package.json
└── .gitignore
```

## Why you need a server at all

Camera and microphone access require a "secure context" — plain HTTP only
counts as secure on `localhost` itself. Opening `index.html` directly by
double-clicking it (a `file://` URL) will get camera/mic access blocked by
most browsers.

## Running it locally

```bash
node server.js
```

Then open **http://localhost:8000** on the same machine. Camera and mic will
work fine here, since `localhost` is a secure context.

No Node? The zero-setup fallback also works for this case:

```bash
python3 -m http.server 8000
```

## Testing on your phone (same Wi-Fi)

A LAN IP like `http://192.168.1.42:8000` is **not** secure context, so the
camera will be blocked there even though it works on localhost. To get
around that for local testing:

```bash
./generate-cert.sh      # creates cert.pem + key.pem (needs openssl)
node server.js           # now auto-detects the certs and serves HTTPS
```

Then visit `https://<your-computer's-LAN-IP>:8000` from your phone's
browser. It'll warn you about the self-signed certificate — that's expected
for local testing; proceed past the warning.

## Deploying somewhere real

For anything beyond your own testing, you'll want real HTTPS from a real
certificate authority. Straightforward options:

- **S3 + CloudFront + ACM** — same pattern as your static-site project:
  upload `index.html`, `css/`, and `js/` to a bucket, put CloudFront in
  front with an ACM cert, done. No server-side code runs here at all, so
  this is genuinely just static hosting — `server.js` is only for local dev.
- **GitHub Pages** or **Netlify/Vercel drag-and-drop** — same idea, even
  less setup, if you want to hand this to someone else to try quickly.

## External dependency

`index.html` pulls TensorFlow.js and the COCO-SSD model from a CDN
(jsDelivr) at runtime — that means whoever opens the app needs internet on
first load (the browser caches it after that). If you eventually want this
fully offline (relevant once you're targeting glasses hardware), the model
files can be downloaded and served locally instead — worth doing once the
CDN dependency becomes a real constraint rather than a convenience.

## Notes

- Captures and voice memos now persist in **IndexedDB**, the browser's
  on-device database — they survive page reloads and closing the tab.
  **Add this page to your iPhone's Home Screen** once you're testing it
  there: Safari deletes a regular tab's stored data after 7 days without
  a direct visit, but Home Screen web apps are exempt from that rule and
  get their own usage clock instead.
- The Data Log panel shows an entry count and an approximate on-device
  storage size (via the Storage API where supported).
- Voice memo transcripts now have a COPY button, and both photos and
  memos have a DELETE button for removing individual entries.
- Voice memo transcription (Vox-Log Recorder) uses the browser's Web Speech
  API, which on Chrome/Safari sends audio to a cloud service to transcribe —
  it is not on-device. Worth knowing before running real conversations
  through it.
- Everything else (inventory, hotbar) still resets on reload — only the
  Data Log persists for now. Say the word if you want inventory/hotbar
  state saved the same way.
