# cricket-audio-console

React + Vite soundboard for live cricket commentary, with two background music decks, match-event pads, global pause, and microphone ducking.

## Run locally

```sh
npm install
npm run dev
```

Start the local development server with `npm run dev`, then open the URL Vite prints in the terminal. Create a production build with `npm run build`.

## Environment settings

The local `.env` file controls the Vite development and preview servers. Defaults are provided in `.env.example`:

```env
APP_HOST=127.0.0.1
APP_PORT=5173
APP_PREVIEW_PORT=4173
APP_STRICT_PORT=true
```

Restart Vite after editing `.env`. Use `APP_HOST=0.0.0.0` only when you need the development/preview server reachable from another device on your network; configure the machine's firewall appropriately. `.env` is ignored by Git; copy `.env.example` when setting up another environment. These are server settings and are not exposed as client-side environment variables.

## Using the console

- **Local audio:** Use **Load local audio** on either deck or **Load clip** on a pad to choose an MP3, WAV, OGG, or M4A file from your computer. Deck A switches cleanly between its local file and YouTube. If a file is missing or the browser cannot decode it, load a supported file or try playback again after dismissing the browser's audio block.
- **YouTube:** Either deck can load its own YouTube watch, short, embed, or live URL (or an 11-character video ID). Deck A and Deck B have independent players and volume/loop controls. Playback depends on network access and the video's embed permissions. Unavailable, private, malformed, or non-embeddable videos are reported in the console.
- **Mic ducking:** Toggle **MIC** to reduce active background decks and pads by the configured percentage. The default 60% reduction leaves audio at 40% of its set volume. Changing the amount while the mic is on applies the new level; newly loaded or started audio uses the current duck level too.
- **Pad behavior:** The soundboard's master **Pads** volume slider changes all SFX levels, including clips already playing, without affecting background decks. Pad clicks restart that pad's clip from the beginning. Each pad also has a Pause/Resume control and a drag handle to rearrange pads; the order is saved with the pad settings. A pad configured for stop mode stops its currently playing clip instead. Pads without a loaded clip are unavailable until a file is selected.
- **Keyboard:** `Space` pauses all audio; `M` (or `F1`) toggles mic ducking. The first five pads can be triggered with `1`–`5` or `Q`, `W`, `E`, `R`, `T`; the sixth pad uses `6`. Shortcuts are ignored while focus is in an input, textarea, select, or editable text area.

Pad labels, hotkeys, playback mode, loop setting, soundboard master volume, duck reduction, and the last YouTube URLs for both decks are stored in browser local storage. Local audio files themselves are not copied into storage; select them again after reloading the page.