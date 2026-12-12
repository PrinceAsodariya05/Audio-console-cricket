const SUPPORTED_AUDIO_TYPES = new Set([
  'audio/mpeg',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/ogg',
  'audio/mp4',
  'audio/x-m4a',
]);

const DECK_NAMES = new Set(['deckA', 'deckB']);

function assertDeckName(deckName) {
  if (!DECK_NAMES.has(deckName)) {
    throw new Error(`Unknown audio deck: ${deckName}`);
  }
}

function validateAudioFile(file) {
  const extension = file?.name?.split('.').pop()?.toLowerCase();
  const supportedExtensions = new Set(['mp3', 'wav', 'ogg', 'm4a']);
  if (!file || (!SUPPORTED_AUDIO_TYPES.has(file.type) && !supportedExtensions.has(extension))) {
    throw new Error('Choose an MP3, WAV, OGG, or M4A audio file.');
  }
}

function createTrackState() {
  return {
    audio: null,
    gain: null,
    source: null,
    objectUrl: null,
    fileName: '',
    volume: 80,
    loop: false,
  };
}

/**
 * Owns all local audio elements and their Web Audio gain nodes.
 * The UI talks to this class through the console context, not directly.
 */
export default class AudioMixerEngine {
  constructor() {
    this.audioContext = null;
    this.duckFactor = 1;
    this.padVolume = 100;
    this.decks = {
      deckA: createTrackState(),
      deckB: createTrackState(),
    };
    this.pads = new Map();
  }

  async ensureAudioContext() {
    if (!this.audioContext) {
      const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextConstructor) {
        throw new Error('Web Audio API is not supported in this browser.');
      }
      this.audioContext = new AudioContextConstructor();
    }

    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
    return this.audioContext;
  }

  validateFile(file) {
    validateAudioFile(file);
  }

  async loadLocal(deckName, file) {
    assertDeckName(deckName);
    validateAudioFile(file);
    this.unloadDeck(deckName);

    const audio = new Audio();
    const objectUrl = URL.createObjectURL(file);
    audio.src = objectUrl;
    audio.preload = 'metadata';

    try {
      const audioContext = await this.ensureAudioContext();
      const source = audioContext.createMediaElementSource(audio);
      const gain = audioContext.createGain();
      source.connect(gain);
      gain.connect(audioContext.destination);

      const track = this.decks[deckName];
      track.audio = audio;
      track.source = source;
      track.gain = gain;
      track.objectUrl = objectUrl;
      track.fileName = file.name;
      track.loop = false;
      this.applyTrackGain(track);
      audio.addEventListener('ended', () => {
        if (!audio.loop) audio.currentTime = 0;
      });
    } catch (error) {
      URL.revokeObjectURL(objectUrl);
      throw error;
    }
  }

  unloadDeck(deckName) {
    assertDeckName(deckName);
    const track = this.decks[deckName];
    if (!track.audio) return;

    track.audio.pause();
    track.audio.removeAttribute('src');
    track.audio.load();
    track.source?.disconnect();
    track.gain?.disconnect();
    if (track.objectUrl) URL.revokeObjectURL(track.objectUrl);
    this.decks[deckName] = {
      ...createTrackState(),
      volume: track.volume,
    };
  }

  async play(deckName) {
    assertDeckName(deckName);
    const track = this.decks[deckName];
    if (!track.audio) throw new Error(`${deckName} has no local audio file loaded.`);
    await this.ensureAudioContext();
    await track.audio.play();
  }

  pause(deckName) {
    assertDeckName(deckName);
    this.decks[deckName].audio?.pause();
  }

  stop(deckName) {
    assertDeckName(deckName);
    const audio = this.decks[deckName].audio;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
  }

  setLoop(deckName, loop) {
    assertDeckName(deckName);
    const track = this.decks[deckName];
    track.loop = Boolean(loop);
    if (track.audio) track.audio.loop = track.loop;
  }

  async seek(deckName, time) {
    assertDeckName(deckName);
    const audio = this.decks[deckName].audio;
    if (!audio || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.min(Math.max(0, time), audio.duration);
  }

  setVolume(deckName, volume) {
    assertDeckName(deckName);
    const track = this.decks[deckName];
    track.volume = Math.min(100, Math.max(0, Number(volume) || 0));
    this.applyTrackGain(track);
  }

  setDuckFactor(factor, rampSeconds = 0.15) {
    this.duckFactor = Math.min(1, Math.max(0, factor));
    for (const track of Object.values(this.decks)) this.applyTrackGain(track, rampSeconds);
    for (const pad of this.pads.values()) this.applyPadGain(pad, rampSeconds);
  }

  setPadVolume(volume, rampSeconds = 0.05) {
    this.padVolume = Math.min(100, Math.max(0, Number(volume) || 0));
    for (const pad of this.pads.values()) this.applyPadGain(pad, rampSeconds);
  }

  applyTrackGain(track, rampSeconds = 0) {
    if (!track.gain || !this.audioContext) return;
    this.rampGain(track.gain, (track.volume / 100) * this.duckFactor, rampSeconds);
  }

  rampGain(gainNode, value, rampSeconds) {
    const parameter = gainNode.gain;
    const now = this.audioContext.currentTime;
    parameter.cancelScheduledValues(now);
    if (rampSeconds > 0) {
      parameter.setValueAtTime(parameter.value, now);
      parameter.linearRampToValueAtTime(value, now + rampSeconds);
    } else {
      parameter.setValueAtTime(value, now);
    }
  }

  loadPad(padId, file) {
    validateAudioFile(file);
    this.unloadPad(padId);
    const audio = new Audio(URL.createObjectURL(file));
    audio.preload = 'metadata';
    const pad = {
      audio,
      gain: null,
      source: null,
      objectUrl: audio.src,
      fileName: file.name,
      started: false,
    };
    this.pads.set(padId, pad);
    return pad.fileName;
  }

  async triggerPad(padId, mode = 'restart', loop = false) {
    const pad = this.pads.get(padId);
    if (!pad) throw new Error(`No audio clip is loaded for ${padId}.`);
    if (mode === 'stop' && !pad.audio.paused) {
      this.stopPad(padId);
      return;
    }

    const audioContext = await this.ensureAudioContext();
    this.connectPad(pad, audioContext);
    pad.audio.loop = Boolean(loop);
    this.applyPadGain(pad);
    pad.audio.currentTime = 0;
    await pad.audio.play();
    pad.started = true;
  }

  connectPad(pad, audioContext) {
    if (!pad.gain) {
      pad.source = audioContext.createMediaElementSource(pad.audio);
      pad.gain = audioContext.createGain();
      pad.source.connect(pad.gain);
      pad.gain.connect(audioContext.destination);
    }
  }

  stopPad(padId) {
    const pad = this.pads.get(padId);
    if (!pad) return;
    pad.audio.pause();
    pad.audio.currentTime = 0;
  }

  pausePad(padId) {
    const pad = this.pads.get(padId);
    if (!pad) throw new Error(`No audio clip is loaded for ${padId}.`);
    pad.audio.pause();
  }

  async resumePad(padId) {
    const pad = this.pads.get(padId);
    if (!pad) throw new Error(`No audio clip is loaded for ${padId}.`);
    if (!pad.started) return this.triggerPad(padId, 'restart', pad.audio.loop);
    const audioContext = await this.ensureAudioContext();
    this.connectPad(pad, audioContext);
    this.applyPadGain(pad);
    await pad.audio.play();
  }

  setPadLoop(padId, loop) {
    const pad = this.pads.get(padId);
    if (pad) pad.audio.loop = Boolean(loop);
  }

  pauseAll() {
    for (const track of Object.values(this.decks)) track.audio?.pause();
    for (const pad of this.pads.values()) pad.audio.pause();
  }

  applyPadGain(pad, rampSeconds = 0) {
    if (pad.gain && this.audioContext) {
      this.rampGain(pad.gain, (this.padVolume / 100) * this.duckFactor, rampSeconds);
    }
  }

  unloadPad(padId) {
    const pad = this.pads.get(padId);
    if (!pad) return;
    pad.audio.pause();
    pad.audio.removeAttribute('src');
    pad.audio.load();
    pad.source?.disconnect();
    pad.gain?.disconnect();
    URL.revokeObjectURL(pad.objectUrl);
    this.pads.delete(padId);
  }

  getDeckState(deckName) {
    assertDeckName(deckName);
    const track = this.decks[deckName];
    return {
      fileName: track.fileName,
      loaded: Boolean(track.audio),
      paused: track.audio?.paused ?? true,
      currentTime: track.audio?.currentTime ?? 0,
      duration: Number.isFinite(track.audio?.duration) ? track.audio.duration : 0,
      volume: track.volume,
      loop: track.loop,
    };
  }

  getPadState(padId) {
    const pad = this.pads.get(padId);
    return {
      loaded: Boolean(pad),
      fileName: pad?.fileName ?? '',
      paused: pad?.audio.paused ?? true,
      currentTime: pad?.audio.currentTime ?? 0,
      duration: Number.isFinite(pad?.audio.duration) ? pad.audio.duration : 0,
      started: pad?.started ?? false,
    };
  }

  destroy() {
    this.pauseAll();
    for (const deckName of DECK_NAMES) this.unloadDeck(deckName);
    for (const padId of this.pads.keys()) this.unloadPad(padId);
    this.audioContext?.close();
    this.audioContext = null;
  }
}
