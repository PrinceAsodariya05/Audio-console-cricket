import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AudioMixerEngine from '../audio/AudioMixerEngine.js';

const AudioConsoleContext = createContext(null);
const STORAGE_KEY = 'cricket-audio-console';
const PRODUCTION_REMOTE_URL = 'wss://audio-console-cricket.onrender.com';
const REMOTE_ACTIONS = new Set([
  'playDeck', 'pauseDeck', 'stopDeck', 'setDeckVolume', 'setDeckLoop', 'seekDeck',
  'pauseAll', 'setMicActive', 'setDuckReductionPercent', 'setPadVolume', 'updatePad',
  'addCustomPad', 'triggerPad', 'setPadPaused', 'reorderPads', 'movePad',
]);
const DEFAULT_PADS = [
  { id: 'six', label: 'SIX', hotkey: '1', mode: 'restart', loop: false },
  { id: 'four', label: 'FOUR', hotkey: '2', mode: 'restart', loop: false },
  { id: 'wicket', label: 'WICKET', hotkey: '3', mode: 'restart', loop: false },
  { id: 'appeal', label: 'APPEAL', hotkey: '4', mode: 'restart', loop: false },
  { id: 'timeout', label: 'TIMEOUT', hotkey: '5', mode: 'restart', loop: false },
];

function readSavedSettings() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    const savedPads = Array.isArray(parsed.pads) ? parsed.pads : [];
    const defaultPadIds = new Set(DEFAULT_PADS.map((pad) => pad.id));
    return {
      pads: [
        ...DEFAULT_PADS.map((pad) => ({
          ...pad,
          ...savedPads.find((savedPad) => savedPad.id === pad.id),
        })),
        ...savedPads.filter((pad) => !defaultPadIds.has(pad.id)),
      ],
      duckReductionPercent: Number.isFinite(parsed.duckReductionPercent)
        ? Math.min(100, Math.max(0, parsed.duckReductionPercent))
        : 60,
      padVolume: Number.isFinite(parsed.padVolume)
        ? Math.min(100, Math.max(0, parsed.padVolume))
        : 100,
      youtubeUrls: {
        deckA: parsed.youtubeUrls?.deckA || parsed.youtubeUrl || '',
        deckB: parsed.youtubeUrls?.deckB || '',
      },
    };
  } catch (error) {
    console.warn('Saved audio-console settings could not be read; using defaults.', error);
    return {
      pads: DEFAULT_PADS,
      duckReductionPercent: 60,
      padVolume: 100,
      youtubeUrls: { deckA: '', deckB: '' },
    };
  }
}

function extractYoutubeId(value) {
  const trimmed = value.trim();
  const isVideoId = (id) => /^[\w-]{11}$/.test(id);
  if (isVideoId(trimmed)) return trimmed;

  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const host = url.hostname.toLowerCase();
    const isYoutubeHost = host === 'youtube.com'
      || host.endsWith('.youtube.com')
      || host === 'youtu.be'
      || host.endsWith('.youtu.be');
    if (!isYoutubeHost || !['http:', 'https:'].includes(url.protocol)) {
      throw new Error('Use a YouTube video URL or 11-character video ID.');
    }

    const shortLinkId = host.endsWith('youtu.be') ? url.pathname.slice(1).split('/')[0] : '';
    const videoId = shortLinkId || url.searchParams.get('v')
      || url.pathname.match(/\/(?:embed|shorts|live)\/([\w-]{11})/)?.[1];
    if (videoId && isVideoId(videoId)) return videoId;
  } catch {
    // Return the same actionable message for malformed and unsupported URLs.
  }
  throw new Error('Enter a valid YouTube URL or 11-character video ID.');
}

function getPlaybackError(error, sourceName) {
  if (error?.name === 'NotSupportedError') {
    return `${sourceName} could not be decoded. Try a playable MP3, WAV, OGG, or M4A file.`;
  }
  if (error?.name === 'NotAllowedError') {
    return `Playback of ${sourceName} was blocked by the browser. Click play again to allow audio.`;
  }
  return error?.message || `Could not play ${sourceName}.`;
}

function isTypingTarget(target) {
  return target instanceof HTMLElement
    && (target.isContentEditable || target.matches('input, textarea, select, [contenteditable="true"]'));
}

let youtubeApiPromise;

function loadYoutubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise((resolve, reject) => {
    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousCallback?.();
      resolve(window.YT);
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => reject(new Error('The YouTube IFrame API could not be loaded.'));
    document.head.appendChild(script);
  });
  return youtubeApiPromise;
}

function createDeckState() {
  return {
    source: 'local',
    fileName: '',
    loaded: false,
    paused: true,
    currentTime: 0,
    duration: 0,
    volume: 80,
    loop: false,
    youtubeUrl: '',
    videoTitle: '',
  };
}

function createSessionCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const values = new Uint8Array(8);
  window.crypto.getRandomValues(values);
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join('');
}

export function AudioConsoleProvider({ children }) {
  const engineRef = useRef(null);
  if (!engineRef.current) engineRef.current = new AudioMixerEngine();
  const engine = engineRef.current;
  const saved = useRef(readSavedSettings()).current;
  const [decks, setDecks] = useState({
    deckA: { ...createDeckState(), youtubeUrl: saved.youtubeUrls.deckA },
    deckB: { ...createDeckState(), youtubeUrl: saved.youtubeUrls.deckB },
  });
  const [pads, setPads] = useState(saved.pads);
  const [padPlayback, setPadPlayback] = useState({});
  const [micActive, setMicActive] = useState(false);
  const [duckReductionPercent, setDuckReductionPercentState] = useState(saved.duckReductionPercent);
  const [padVolume, setPadVolumeState] = useState(saved.padVolume);
  const [error, setError] = useState('');
  const youtubePlayersRef = useRef({ deckA: null, deckB: null });
  const youtubeReadyRefs = useRef({ deckA: null, deckB: null });
  const youtubeVolumeRefs = useRef({ deckA: 80, deckB: 80 });
  const duckFactorRef = useRef(1);
  const youtubeLoopRefs = useRef({ deckA: false, deckB: false });
  const requestedYoutubeIdsRef = useRef({ deckA: '', deckB: '' });
  const remoteSocketRef = useRef(null);
  const remoteRoleRef = useRef('');
  const remoteActionsRef = useRef({});
  const remoteSnapshotRef = useRef(null);
  const [remoteRole, setRemoteRole] = useState('');
  const [remoteStatus, setRemoteStatus] = useState('disconnected');
  const [remoteCode, setRemoteCode] = useState('');

  const sendRemoteCommand = useCallback((action, args) => {
    if (remoteRoleRef.current !== 'controller') return false;
    const socket = remoteSocketRef.current;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'command', action, args }));
    } else {
      setError('The host connection is unavailable. Reconnect before controlling audio.');
    }
    return true;
  }, []);

  useEffect(() => {
    engine.setPadVolume(saved.padVolume, 0);
  }, [engine, saved.padVolume]);

  const persist = useCallback((updates) => {
    const current = readSavedSettings();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...updates }));
  }, []);

  const updateDeck = useCallback((deckName, changes) => {
    setDecks((current) => ({ ...current, [deckName]: { ...current[deckName], ...changes } }));
  }, []);

  const joinRemote = useCallback((role, requestedCode = '') => {
    const code = role === 'host' ? createSessionCode() : requestedCode.trim().toUpperCase();
    if (!['host', 'controller'].includes(role) || !/^[A-Z0-9]{6,12}$/.test(code)) {
      setError('Enter a valid host session code.');
      return;
    }

    const relayUrl = import.meta.env.VITE_REMOTE_WS_URL
      || (import.meta.env.DEV ? 'ws://localhost:8787' : PRODUCTION_REMOTE_URL);
    if (import.meta.env.PROD && !relayUrl.startsWith('wss://')) {
      setRemoteStatus('error');
      setError('Production remote relay URL must use wss://; update VITE_REMOTE_WS_URL in Vercel and redeploy.');
      return;
    }
    const relayHost = new URL(relayUrl).host;

    remoteSocketRef.current?.close();
    remoteRoleRef.current = role;
    setRemoteRole(role);
    setRemoteStatus('connecting');
    setRemoteCode(code);
    setError('');

    let socket;
    try {
      socket = new WebSocket(relayUrl);
    } catch (connectionError) {
      setRemoteStatus('error');
      setError(`Could not connect to ${relayHost}: ${connectionError.message}`);
      return;
    }
    remoteSocketRef.current = socket;

    socket.addEventListener('open', () => {
      socket.send(JSON.stringify({ type: 'join', role, code }));
    });
    socket.addEventListener('message', (event) => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        setError('The remote relay sent an invalid message.');
        return;
      }

      if (message.type === 'joined') {
        setRemoteStatus(role === 'host' ? 'waiting' : 'connected');
      } else if (message.type === 'error') {
        setRemoteStatus('error');
        setError(message.message || 'The remote session could not be joined.');
      } else if (message.type === 'controller-connected' && role === 'host') {
        setRemoteStatus('connected');
      } else if (message.type === 'controller-disconnected' && role === 'host') {
        setRemoteStatus('waiting');
      } else if (message.type === 'host-disconnected' && role === 'controller') {
        setRemoteStatus('disconnected');
        setError('The host disconnected from this session.');
      } else if (message.type === 'command' && role === 'host') {
        if (REMOTE_ACTIONS.has(message.action)) {
          remoteActionsRef.current[message.action]?.(...message.args);
        }
      } else if (message.type === 'snapshot' && role === 'controller') {
        const state = message.state;
        if (!state || !Array.isArray(state.pads) || !state.decks) return;
        setDecks(state.decks);
        setPads(state.pads);
        setPadPlayback(state.padPlayback || {});
        setMicActive(Boolean(state.micActive));
        setDuckReductionPercentState(state.duckReductionPercent ?? 60);
        setPadVolumeState(state.padVolume ?? 100);
        setError(state.error || '');
      }
    });
    socket.addEventListener('error', () => {
      setRemoteStatus('error');
      setError(`Remote relay connection to ${relayHost} failed. Check that the Render service is running.`);
    });
    socket.addEventListener('close', () => {
      if (remoteSocketRef.current !== socket) return;
      setRemoteStatus((current) => current === 'error' ? current : 'disconnected');
    });
  }, []);

  const disconnectRemote = useCallback(() => {
    remoteRoleRef.current = '';
    remoteSocketRef.current?.close();
    remoteSocketRef.current = null;
    setRemoteRole('');
    setRemoteStatus('disconnected');
    setRemoteCode('');
    setError('');
  }, []);

  useEffect(() => () => remoteSocketRef.current?.close(), []);

  useEffect(() => {
    remoteSnapshotRef.current = {
      decks,
      pads,
      padPlayback,
      micActive,
      duckReductionPercent,
      padVolume,
      error,
    };
  }, [decks, pads, padPlayback, micActive, duckReductionPercent, padVolume, error]);

  useEffect(() => {
    if (remoteRole !== 'host' || !['waiting', 'connected'].includes(remoteStatus)) return undefined;
    const intervalId = window.setInterval(() => {
      const socket = remoteSocketRef.current;
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'snapshot', state: remoteSnapshotRef.current }));
      }
    }, 350);
    return () => window.clearInterval(intervalId);
  }, [remoteRole, remoteStatus]);

  const refreshPlaybackState = useCallback(() => {
    if (remoteRole === 'controller') return;

    const nextPadPlayback = {};
    for (const pad of pads) nextPadPlayback[pad.id] = engine.getPadState(pad.id);
    setPadPlayback(nextPadPlayback);

    setDecks((current) => {
      const updated = { ...current };
      for (const deckName of ['deckA', 'deckB']) {
        const player = youtubePlayersRef.current[deckName];
        if (current[deckName].source === 'youtube' && player) {
          let currentTime = 0;
          let duration = 0;
          let paused = true;
          let videoTitle = current[deckName].videoTitle;
          try {
            currentTime = player.getCurrentTime() || 0;
            duration = player.getDuration() || 0;
            paused = player.getPlayerState() !== window.YT.PlayerState.PLAYING;
            if (current[deckName].loaded) videoTitle = player.getVideoData()?.title || videoTitle;
          } catch {
            // The player can briefly be between initialization states.
          }
          updated[deckName] = { ...current[deckName], currentTime, duration, paused, videoTitle };
        } else if (current[deckName].source === 'local') {
          updated[deckName] = { ...current[deckName], ...engine.getDeckState(deckName) };
        }
      }

      return updated;
    });
  }, [engine, pads, remoteRole]);

  useEffect(() => {
    let active = true;
    const initializePlayers = loadYoutubeApi().then((YT) => {
      if (!active) return { deckA: null, deckB: null };
      const readiness = {};
      for (const deckName of ['deckA', 'deckB']) {
        readiness[deckName] = new Promise((resolve) => {
          youtubePlayersRef.current[deckName] = new YT.Player(`youtube-player-${deckName}`, {
            width: 640,
            height: 360,
            playerVars: {
              autoplay: 0,
              controls: 1,
              disablekb: 0,
              playsinline: 1,
              origin: window.location.origin,
            },
            events: {
              onReady: (event) => {
                Object.assign(event.target.getIframe().style, {
                  width: '100%',
                  height: '100%',
                  position: 'absolute',
                  inset: '0',
                });
                event.target.setVolume(Math.round(youtubeVolumeRefs.current[deckName] * duckFactorRef.current));
                resolve(event.target);
              },
              onError: (event) => {
                if (!requestedYoutubeIdsRef.current[deckName]) return;
                const messages = {
                  2: 'YouTube rejected that video ID. Check the URL and try again.',
                  5: 'YouTube could not play this video in the embedded player.',
                  100: 'This YouTube video is unavailable, private, or has been removed.',
                  101: 'This YouTube video does not allow playback in an embedded player.',
                  150: 'This YouTube video does not allow playback in an embedded player.',
                  153: 'YouTube could not verify the player request. Reload the page and try again.',
                };
                const message = messages[event.data] || `YouTube could not play this video (error ${event.data}).`;
                setError(`${deckName === 'deckA' ? 'Deck A' : 'Deck B'}: ${message}`);
                updateDeck(deckName, {
                  loaded: false,
                  paused: true,
                  currentTime: 0,
                  duration: 0,
                  videoTitle: message,
                });
              },
              onStateChange: (event) => {
                if (event.data === YT.PlayerState.ENDED && youtubeLoopRefs.current[deckName]) {
                  event.target.seekTo(0, true);
                  event.target.playVideo();
                }
              },
            },
          });
        });
      }
      return Promise.all([readiness.deckA, readiness.deckB]).then(([deckA, deckB]) => ({ deckA, deckB }));
    }).catch((apiError) => {
      if (active) setError(apiError.message);
      return null;
    });

    youtubeReadyRefs.current = {
      deckA: initializePlayers.then((players) => players?.deckA || null),
      deckB: initializePlayers.then((players) => players?.deckB || null),
    };
    return () => {
      active = false;
      for (const player of Object.values(youtubePlayersRef.current)) player?.destroy();
    };
  }, [updateDeck]);

  useEffect(() => {
    const intervalId = window.setInterval(refreshPlaybackState, 120);
    return () => window.clearInterval(intervalId);
  }, [refreshPlaybackState]);

  useEffect(() => () => engine.destroy(), [engine]);

  useEffect(() => {
    persist({
      pads,
      duckReductionPercent,
      padVolume,
      youtubeUrls: {
        deckA: decks.deckA.youtubeUrl,
        deckB: decks.deckB.youtubeUrl,
      },
    });
  }, [decks.deckA.youtubeUrl, decks.deckB.youtubeUrl, duckReductionPercent, padVolume, pads, persist]);

  const chooseLocalFile = useCallback(async (deckName, file) => {
    if (remoteRoleRef.current === 'controller') return;
    engine.validateFile(file);
    setError('');
    requestedYoutubeIdsRef.current[deckName] = '';
    youtubePlayersRef.current[deckName]?.stopVideo();
    youtubePlayersRef.current[deckName]?.clearVideo();
    updateDeck(deckName, { source: 'local', youtubeUrl: '', videoTitle: '', paused: true, currentTime: 0, duration: 0 });
    await engine.loadLocal(deckName, file);
    engine.setVolume(deckName, decks[deckName].volume);
    updateDeck(deckName, { ...engine.getDeckState(deckName), source: 'local' });
  }, [decks.deckA.volume, decks.deckB.volume, engine, updateDeck]);

  const playDeck = useCallback(async (deckName) => {
    if (sendRemoteCommand('playDeck', [deckName])) return;
    setError('');
    if (decks[deckName].source === 'youtube') {
      const player = await youtubeReadyRefs.current[deckName];
      if (!player) throw new Error('YouTube player is unavailable. Check your connection and reload the page.');
      if (!decks[deckName].loaded) throw new Error('Load a playable YouTube video before pressing play.');
      player.playVideo();
      return;
    }
    try {
      await engine.play(deckName);
      updateDeck(deckName, { paused: false });
    } catch (playbackError) {
      throw new Error(getPlaybackError(playbackError, decks[deckName].fileName || 'the selected audio file'));
    }
  }, [decks, engine, sendRemoteCommand, updateDeck]);

  const pauseDeck = useCallback((deckName) => {
    if (sendRemoteCommand('pauseDeck', [deckName])) return;
    if (decks[deckName].source === 'youtube') {
      youtubePlayersRef.current[deckName]?.pauseVideo();
    } else {
      engine.pause(deckName);
    }
    updateDeck(deckName, { paused: true });
  }, [decks, engine, sendRemoteCommand, updateDeck]);

  const stopDeck = useCallback((deckName) => {
    if (sendRemoteCommand('stopDeck', [deckName])) return;
    if (decks[deckName].source === 'youtube') {
      youtubePlayersRef.current[deckName]?.stopVideo();
    } else {
      engine.stop(deckName);
    }
    updateDeck(deckName, { paused: true, currentTime: 0 });
  }, [decks, engine, sendRemoteCommand, updateDeck]);

  const setDeckVolume = useCallback((deckName, volume) => {
    if (sendRemoteCommand('setDeckVolume', [deckName, volume])) return;
    const normalized = Math.min(100, Math.max(0, Number(volume) || 0));
    if (decks[deckName].source === 'youtube') {
      youtubeVolumeRefs.current[deckName] = normalized;
      youtubePlayersRef.current[deckName]?.setVolume(Math.round(normalized * duckFactorRef.current));
    } else {
      engine.setVolume(deckName, normalized);
    }
    updateDeck(deckName, { volume: normalized });
  }, [decks, engine, sendRemoteCommand, updateDeck]);

  const setDeckLoop = useCallback((deckName, loop) => {
    if (sendRemoteCommand('setDeckLoop', [deckName, loop])) return;
    engine.setLoop(deckName, loop);
    youtubeLoopRefs.current[deckName] = Boolean(loop);
    updateDeck(deckName, { loop: Boolean(loop) });
  }, [engine, sendRemoteCommand, updateDeck]);

  const seekDeck = useCallback(async (deckName, time) => {
    if (sendRemoteCommand('seekDeck', [deckName, time])) return;
    if (decks[deckName].source === 'youtube') {
      youtubePlayersRef.current[deckName]?.seekTo(time, true);
    } else {
      await engine.seek(deckName, time);
    }
    updateDeck(deckName, { currentTime: time });
  }, [decks, engine, sendRemoteCommand, updateDeck]);

  const loadYoutube = useCallback(async (deckName, url) => {
    if (remoteRoleRef.current === 'controller') return;
    setError('');
    const videoId = extractYoutubeId(url);
    const player = await youtubeReadyRefs.current[deckName];
    if (!player) throw new Error('YouTube player is unavailable. Check your connection and try again.');
    requestedYoutubeIdsRef.current[deckName] = videoId;
    engine.unloadDeck(deckName);
    youtubeVolumeRefs.current[deckName] = decks[deckName].volume;
    player.setVolume(Math.round(youtubeVolumeRefs.current[deckName] * duckFactorRef.current));
    player.stopVideo();
    updateDeck(deckName, {
      source: 'youtube',
      fileName: '',
      loaded: true,
      paused: true,
      currentTime: 0,
      duration: 0,
      videoTitle: 'YouTube video',
      youtubeUrl: url,
    });
    const youtubeUrls = {
      deckA: decks.deckA.youtubeUrl,
      deckB: decks.deckB.youtubeUrl,
      [deckName]: url,
    };
    persist({ youtubeUrls });
    player.cueVideoById(videoId);
  }, [decks, engine, persist, updateDeck]);

  const setMicActiveState = useCallback((active) => {
    if (sendRemoteCommand('setMicActive', [active])) return;
    const factor = active ? (100 - duckReductionPercent) / 100 : 1;
    duckFactorRef.current = factor;
    engine.setDuckFactor(factor, 0.15);
    for (const deckName of ['deckA', 'deckB']) {
      youtubePlayersRef.current[deckName]?.setVolume(Math.round(youtubeVolumeRefs.current[deckName] * factor));
    }
    setMicActive(Boolean(active));
  }, [duckReductionPercent, engine, sendRemoteCommand]);

  const setDuckReductionPercent = useCallback((value) => {
    if (sendRemoteCommand('setDuckReductionPercent', [value])) return;
    const normalized = Math.min(100, Math.max(0, Number(value) || 0));
    setDuckReductionPercentState(normalized);
    if (micActive) {
      const factor = (100 - normalized) / 100;
      duckFactorRef.current = factor;
      engine.setDuckFactor(factor, 0.15);
      for (const deckName of ['deckA', 'deckB']) {
        youtubePlayersRef.current[deckName]?.setVolume(Math.round(youtubeVolumeRefs.current[deckName] * factor));
      }
    }
  }, [engine, micActive, sendRemoteCommand]);

  const setPadVolume = useCallback((value) => {
    if (sendRemoteCommand('setPadVolume', [value])) return;
    const normalized = Math.min(100, Math.max(0, Number(value) || 0));
    setPadVolumeState(normalized);
    engine.setPadVolume(normalized);
  }, [engine, sendRemoteCommand]);

  const pauseAll = useCallback(() => {
    if (sendRemoteCommand('pauseAll', [])) return;
    engine.pauseAll();
    for (const player of Object.values(youtubePlayersRef.current)) player?.pauseVideo();
    setDecks((current) => ({
      ...current,
      deckA: { ...current.deckA, paused: true },
      deckB: { ...current.deckB, paused: true },
    }));
  }, [engine, sendRemoteCommand]);

  const updatePad = useCallback((padId, changes) => {
    if (sendRemoteCommand('updatePad', [padId, changes])) return;
    if (Object.hasOwn(changes, 'loop')) engine.setPadLoop(padId, changes.loop);
    setPads((current) => current.map((pad) => pad.id === padId ? { ...pad, ...changes } : pad));
  }, [engine, sendRemoteCommand]);

  const addCustomPad = useCallback(() => {
    if (sendRemoteCommand('addCustomPad', [])) return;
    const id = `custom-${Date.now()}`;
    setPads((current) => [...current, {
      id,
      label: `CUSTOM ${current.filter((pad) => pad.id.startsWith('custom-')).length + 1}`,
      hotkey: '',
      mode: 'restart',
      loop: false,
    }]);
    return id;
  }, [sendRemoteCommand]);

  const loadPadFile = useCallback((padId, file) => {
    if (remoteRoleRef.current === 'controller') return;
    setError('');
    const fileName = engine.loadPad(padId, file);
    setPadPlayback((current) => ({
      ...current,
      [padId]: { loaded: true, fileName, paused: true, currentTime: 0, duration: 0 },
    }));
  }, [engine]);

  const triggerPad = useCallback(async (padId) => {
    if (sendRemoteCommand('triggerPad', [padId])) return;
    const pad = pads.find((item) => item.id === padId);
    if (!pad) return;
    setError('');
    try {
      await engine.triggerPad(padId, pad.mode, pad.loop);
      refreshPlaybackState();
    } catch (playbackError) {
      const message = playbackError.message.includes('No audio clip')
        ? `Load an audio clip for ${pad.label} before triggering it.`
        : getPlaybackError(playbackError, pad.label);
      setError(message);
    }
  }, [engine, pads, refreshPlaybackState, sendRemoteCommand]);

  const setPadPaused = useCallback(async (padId, paused) => {
    if (sendRemoteCommand('setPadPaused', [padId, paused])) return;
    const pad = pads.find((item) => item.id === padId);
    if (!pad) return;
    try {
      if (paused) engine.pausePad(padId);
      else await engine.resumePad(padId);
      refreshPlaybackState();
    } catch (playbackError) {
      setError(getPlaybackError(playbackError, pad.label));
    }
  }, [engine, pads, refreshPlaybackState, sendRemoteCommand]);

  const reorderPads = useCallback((sourceId, targetId) => {
    if (sendRemoteCommand('reorderPads', [sourceId, targetId])) return;
    if (!sourceId || !targetId || sourceId === targetId) return;
    setPads((current) => {
      const sourceIndex = current.findIndex((pad) => pad.id === sourceId);
      const targetIndex = current.findIndex((pad) => pad.id === targetId);
      if (sourceIndex < 0 || targetIndex < 0) return current;
      const reordered = [...current];
      const [movedPad] = reordered.splice(sourceIndex, 1);
      reordered.splice(targetIndex, 0, movedPad);
      return reordered;
    });
  }, [sendRemoteCommand]);

  const movePad = useCallback((padId, offset) => {
    if (sendRemoteCommand('movePad', [padId, offset])) return;
    setPads((current) => {
      const sourceIndex = current.findIndex((pad) => pad.id === padId);
      const targetIndex = sourceIndex + offset;
      if (sourceIndex < 0 || targetIndex < 0 || targetIndex >= current.length) return current;
      const reordered = [...current];
      [reordered[sourceIndex], reordered[targetIndex]] = [reordered[targetIndex], reordered[sourceIndex]];
      return reordered;
    });
  }, [sendRemoteCommand]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (
        event.repeat
        || event.altKey
        || event.ctrlKey
        || event.metaKey
        || [' ', 'm', 'f1'].includes(event.key.toLowerCase())
        || isTypingTarget(event.target)
      ) return;
      const key = event.key.toLowerCase();
      const padIndex = pads.findIndex((pad, index) => {
        const numericShortcut = index < 6 ? String(index + 1) : '';
        const letterShortcut = ['q', 'w', 'e', 'r', 't'][index] || '';
        if (index < 6) return numericShortcut === key || letterShortcut === key;
        return pad.hotkey?.toLowerCase() === key;
      });
      const pad = pads[padIndex];
      if (pad) triggerPad(pad.id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pads, triggerPad]);

  const value = useMemo(() => ({
    decks,
    pads,
    padPlayback,
    micActive,
    duckReductionPercent,
    padVolume,
    error,
    remoteRole,
    remoteStatus,
    remoteCode,
    joinRemote,
    disconnectRemote,
    chooseLocalFile,
    playDeck,
    pauseDeck,
    stopDeck,
    setDeckVolume,
    setDeckLoop,
    seekDeck,
    loadYoutube,
    pauseAll,
    setMicActive: setMicActiveState,
    setDuckReductionPercent,
    setPadVolume,
    updatePad,
    addCustomPad,
    loadPadFile,
    triggerPad,
    setPadPaused,
    reorderPads,
    movePad,
    clearError: () => setError(''),
  }), [
    decks, pads, padPlayback, micActive, duckReductionPercent, padVolume, error,
    remoteRole, remoteStatus, remoteCode, joinRemote, disconnectRemote, chooseLocalFile,
    playDeck, pauseDeck, stopDeck, setDeckVolume, setDeckLoop, seekDeck, loadYoutube,
    pauseAll, setMicActiveState, setDuckReductionPercent, setPadVolume, updatePad, addCustomPad,
    loadPadFile, triggerPad, setPadPaused, reorderPads, movePad,
  ]);
  remoteActionsRef.current = value;

  return (
    <AudioConsoleContext.Provider value={value}>
      {children}
    </AudioConsoleContext.Provider>
  );
}

export function useAudioConsole() {
  const context = useContext(AudioConsoleContext);
  if (!context) throw new Error('useAudioConsole must be used inside AudioConsoleProvider.');
  return context;
}
