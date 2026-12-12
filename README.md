# cricket-audio-console

React + Vite soundboard for live cricket commentary, with two background music decks, match-event pads, global pause, and microphone ducking.

## Run locally

```sh
npm install
npm run dev
```

Start the local development server with `npm run dev`, then open the URL Vite prints in the terminal. Create a production build with `npm run build`.

## Remote host controller

Run the relay and web app in separate terminals:

```sh
npm run remote
npm run dev
```

Choose **Host · ID 1** on the audio machine and share its session code. On the second device, open the same web app, choose **Host controller · ID 2**, and enter that code. The host loads local files; the controller can use playback, soundboard, volume, loop, seek, and microphone controls. The relay supports one host and one controller per session and keeps session state in memory.

For another device, set `VITE_REMOTE_WS_URL` in `.env` to the relay's reachable address, such as `ws://192.168.1.20:8787` for a trusted local network. The Vite app and relay must both be reachable by the controller; configure the firewall for their ports. The default relay listens on port `8787` on all interfaces.

IDs identify the interface role; they are not authentication. Session codes are temporary pairing codes, not a security boundary. The relay uses unencrypted WebSockets by default and has no user authentication, so use it only on a trusted network. A public deployment needs an authenticated `wss://` endpoint and server-side access controls.

## Deploy frontend and relay separately

For the Render web service, use `npm ci` as the build command and `npm start` as the start command. Render supplies `PORT`; the relay listens on it and responds with `ok` at `/health`. For the Vercel Vite project, use `npm run build` and `dist` as the output directory. Production defaults to `wss://audio-console-cricket.onrender.com`; set `VITE_REMOTE_WS_URL` in Vercel only when overriding that relay, then redeploy because Vite embeds this value at build time.

## Environment settings

The local `.env` file controls the Vite development and preview servers. Defaults are provided in `.env.example`:

```env
APP_HOST=127.0.0.1
APP_PORT=5173
APP_PREVIEW_PORT=4173
APP_STRICT_PORT=true
VITE_REMOTE_WS_URL=ws://localhost:8787
```

Restart Vite after editing `.env`. Use `APP_HOST=0.0.0.0` only when you need the development/preview server reachable from another device on your network; configure the machine's firewall appropriately. `.env` is ignored by Git; copy `.env.example` when setting up another environment. `APP_*` values are server settings; `VITE_REMOTE_WS_URL` is exposed to the browser and selects the WebSocket relay endpoint. The relay also accepts `REMOTE_HOST` and `REMOTE_PORT` environment variables; defaults are `0.0.0.0` and `8787`.

## Using the console


Pad labels, hotkeys, playback mode, loop setting, soundboard master volume, duck reduction, and the last YouTube URLs for both decks are stored in browser local storage. Local audio files themselves are not copied into storage; select them again after reloading the page.