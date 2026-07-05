# AEGIS AR HUD

A camera-overlay AR HUD: live object detection (TensorFlow.js + COCO-SSD),
a functional inventory system (hotbar, radial menu, panels), and a data log
fed by two real tools — a camera capture module and a voice-memo recorder.

## File structure

```
aegis-ar-hud/
├── index.html              # markup, links css/style.css, loads js/main.js as a module
├── css/
│   └── style.css            # all styling
├── js/
│   ├── main.js               # bootstrap — the only file that wires every layer together
│   ├── engine.js              # state + business logic. No DOM references at all.
│   ├── storage.js              # IndexedDB persistence. Only the engine calls this.
│   ├── renderer.js              # the only layer allowed to touch UI chrome DOM
│   └── sensors/
│       ├── camera.js               # owns the <video> element + media stream
│       ├── vision.js                # COCO-SSD detection loop
│       └── speech.js                 # voice commands + dictation
├── server.js                # zero-dependency Node static server (HTTP, or HTTPS if certs exist)
├── generate-cert.sh          # makes a self-signed cert for HTTPS local testing
├── package.json
└── .gitignore
```

### Why it's split this way

Four layers, each with one job:

- **engine** — the single source of truth (inventory, hotbar, data log, settings,
  which panel is open, current detections). Pure data and logic. It emits an
  event every time something changes, but it has no idea what's listening.
- **sensors** — camera, object detection, speech. Each one emits results
  through a callback and doesn't know or care who's using them.
- **storage** — IndexedDB access, used only by the engine.
- **renderer** — the only file allowed to touch panels, buttons, the hotbar,
  the inventory grid, or any HUD text. It subscribes to engine events and
  redraws; it never mutates state directly except by calling an engine
  method in response to a real click or drag.
- **main.js** — the one file allowed to know about all of the above at once.
  It wires sensor output into engine calls (a recognized voice command becomes
  `engine.openPanelByName(...)`, a detection frame becomes `engine.setDetections(...)`).

The point of this split is the display target is the part most likely to
change later (phone screen today, an embedded microdisplay eventually), while
the engine and sensor layers are the part that should carry forward mostly
untouched. When that day comes, only `renderer.js` needs a rewrite.

Uses native ES modules (`<script type="module">`) — no bundler, no build
step, works straight off `server.js` or any static host.

## Voice commands

Turn on **VOICE COMMANDS** in the Settings panel to enable continuous
listening (off by default — it's an opt-in, since it means the mic stays
live). While it's on, a red **LISTENING** indicator stays visible at the
top of the screen as a reminder the mic is active.

Recognized phrases:

| Say | Does |
|---|---|
| "show the hud" | un-hides the HUD |
| "hide the hud" | hides all HUD chrome, leaves the camera feed |
| "open inventory" / "inventory" | opens the Inventory panel |
| "open status" / "status" | opens the Status panel |
| "open map" / "map" | opens the Map panel |
| "open log" / "log" | opens the Data Log panel |
| "open settings" / "settings" | opens the Settings panel |
| "close" / "go back" / "dismiss" | closes whatever panel is open |
| "take a photo" / "capture" | runs Holo-Capture |
| "slot one" through "slot six" | activates that hotbar slot |
| "clear the log" | clears the Data Log |
| "reset the inventory" | resets inventory + hotbar to defaults |

Saying anything that opens a panel (or shows the HUD) while it's hidden
brings the HUD back automatically first.

Two honest caveats:

- Voice commands run through the same Web Speech API as Vox-Log dictation,
  which sends audio to a cloud service to transcribe — it is not on-device.
- Continuous recognition on iOS Safari has a known quirk where it stops
  itself after a pause even with `continuous: true` set. `speech.js` detects
  this and restarts automatically, but you may notice a brief gap.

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
