import { useState } from 'react';
import {
  AudioLines,
  Check,
  CircleStop,
  ExternalLink,
  FileAudio2,
  Link2,
  LoaderCircle,
  Pause,
  Play,
  Repeat2,
  Volume2,
  Youtube,
} from 'lucide-react';
import { useAudioConsole } from '../context/AudioConsoleContext.jsx';

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

function getYoutubeWatchUrl(value) {
  const trimmed = value.trim();
  if (/^[\w-]{11}$/.test(trimmed)) return `https://www.youtube.com/watch?v=${trimmed}`;

  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const host = url.hostname.toLowerCase();
    if (
      host === 'youtube.com'
      || host.endsWith('.youtube.com')
      || host === 'youtu.be'
      || host.endsWith('.youtu.be')
    ) return url.href;
  } catch {
    return '';
  }
  return '';
}

export default function BackgroundDeck({ name, title, subtitle, primary = false }) {
  const {
    decks,
    chooseLocalFile,
    playDeck,
    pauseDeck,
    stopDeck,
    setDeckVolume,
    setDeckLoop,
    seekDeck,
    loadYoutube,
    remoteRole,
  } = useAudioConsole();
  const deck = decks[name];
  const [youtubeInput, setYoutubeInput] = useState(deck.youtubeUrl);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');
  const progress = deck.duration > 0 ? (deck.currentTime / deck.duration) * 100 : 0;
  const titleText = deck.source === 'youtube'
    ? deck.videoTitle || `YouTube · ${deck.youtubeUrl || 'Video loaded'}`
    : deck.fileName || 'No track loaded';
  const youtubeWatchUrl = deck.source === 'youtube'
    && !deck.loaded
    && /(?:does not allow playback|could not play this video) in the embedded player/i.test(deck.videoTitle)
    ? getYoutubeWatchUrl(deck.youtubeUrl)
    : '';

  const onFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setLocalError('');
    try {
      await chooseLocalFile(name, file);
    } catch (error) {
      setLocalError(error.message);
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  };

  const togglePlayback = async () => {
    setLocalError('');
    try {
      if (deck.paused) await playDeck(name);
      else pauseDeck(name);
    } catch (error) {
      setLocalError(error.message);
    }
  };

  const onYoutubeSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setLocalError('');
    try {
      await loadYoutube(name, youtubeInput);
    } catch (error) {
      setLocalError(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`relative overflow-hidden rounded-2xl border bg-[#171c18] shadow-2xl shadow-black/20 ${primary ? 'border-lime-300/25' : 'border-white/10'}`}>
      <div className={`absolute inset-x-0 top-0 h-px ${primary ? 'bg-gradient-to-r from-transparent via-lime-300/70 to-transparent' : 'bg-gradient-to-r from-transparent via-white/20 to-transparent'}`} />
      <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <span className={`grid h-8 w-8 place-items-center rounded-lg ${primary ? 'bg-lime-300/10 text-lime-300' : 'bg-sky-300/10 text-sky-200'}`}>
            <AudioLines size={16} />
          </span>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/40">{title}</p>
            <p className="mt-0.5 text-[10px] text-white/60">{subtitle}</p>
          </div>
        </div>
        <span className={`rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.17em] ${deck.source === 'youtube' ? 'border-red-300/20 bg-red-300/10 text-red-200' : 'border-white/10 bg-white/[0.04] text-white/45'}`}>
          {deck.source}
        </span>
      </div>

      <div className="px-3 py-2">
        <div className="flex min-w-0 items-center gap-3">
          <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${deck.loaded ? 'bg-white/[0.06] text-lime-300' : 'bg-white/[0.04] text-white/30'}`}>
            {deck.source === 'youtube' ? <Youtube size={16} /> : <FileAudio2 size={16} />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-white" title={titleText}>{titleText}</p>
            <p className="mt-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-white/35">
              {deck.loaded ? (deck.paused ? 'Ready to play' : 'Now playing') : 'Load a source to get started'}
            </p>
            {youtubeWatchUrl && (
              <a
                href={youtubeWatchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-[9px] font-bold text-red-200 hover:text-red-100"
              >
                Embedded playback unavailable · Open on YouTube <ExternalLink size={10} />
              </a>
            )}
          </div>
        </div>

        <div className={`mt-2 ${remoteRole === 'host' && deck.source === 'youtube' ? 'block' : 'hidden'}`}>
          <div className="relative mx-auto aspect-video min-h-[200px] w-full max-w-[356px] overflow-hidden rounded-xl bg-black">
            <div id={`youtube-player-${name}`} className="absolute inset-0" />
          </div>
        </div>

        {remoteRole !== 'controller' && <div className="mt-2 grid grid-cols-[minmax(96px,0.65fr)_minmax(0,1.35fr)] gap-1.5">
          <label className="flex min-h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-1.5 text-[9px] font-bold text-white/75 transition hover:border-lime-300/30 hover:bg-white/[0.07]">
            <FileAudio2 size={12} className="text-lime-300" />
            Load local audio
            <input className="sr-only" type="file" accept=".mp3,.wav,.ogg,.m4a,audio/*" onChange={onFileChange} />
          </label>
          <form onSubmit={onYoutubeSubmit} className="min-w-0">
            <div className="flex min-w-0 gap-1.5">
              <div className="relative min-w-0 flex-1">
                <Link2 size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35" />
                <input
                  className="h-8 w-full rounded-lg border border-white/10 bg-[#0f130f] pl-8 pr-2 text-[9px] text-white outline-none placeholder:text-white/30 focus:border-red-300/40"
                  value={youtubeInput}
                  onChange={(event) => setYoutubeInput(event.target.value)}
                  onBlur={() => setYoutubeInput((value) => value.trim())}
                  placeholder="Paste YouTube URL or video ID"
                  aria-label={`${title} YouTube URL`}
                />
              </div>
              <button disabled={busy} type="submit" className="flex min-h-8 shrink-0 items-center gap-1 rounded-lg bg-red-500 px-2 text-[8px] font-black uppercase tracking-[0.08em] text-white transition hover:bg-red-400 disabled:opacity-60">
                {busy ? <LoaderCircle size={12} className="animate-spin" /> : <Youtube size={13} />}
                YouTube
              </button>
            </div>
          </form>
        </div>}

        {localError && <p role="alert" className="mt-2 text-[10px] font-medium text-red-300">{localError}</p>}

        <div className="mt-2 rounded-xl border border-white/[0.07] bg-black/20 px-2.5 py-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={!deck.loaded}
              onClick={togglePlayback}
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 ${primary ? 'bg-lime-300 text-[#15200d] hover:bg-lime-200' : 'bg-sky-300 text-[#10202b] hover:bg-sky-200'}`}
              aria-label={deck.paused ? `Play ${title}` : `Pause ${title}`}
            >
              {deck.paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
            </button>
            <button type="button" onClick={() => stopDeck(name)} disabled={!deck.loaded} className="grid h-8 w-8 place-items-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white disabled:opacity-25" aria-label={`Stop ${title}`}>
              <CircleStop size={15} />
            </button>
            <div className="ml-auto flex items-center gap-2 font-mono text-[11px] tabular-nums text-white/55">
              <span className="text-white">{formatTime(deck.currentTime)}</span>
              <span>/</span>
              <span>{formatTime(deck.duration)}</span>
            </div>
          </div>

          <div className="mt-1.5">
            <input
              type="range"
              min="0"
              max={Math.max(deck.duration, 0)}
              step="0.1"
              value={Math.min(deck.currentTime, deck.duration)}
              onChange={(event) => seekDeck(name, Number(event.target.value))}
              disabled={!deck.loaded || deck.duration <= 0}
              aria-label={`${title} playback position`}
              className={`h-1.5 w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-30 ${primary ? 'accent-lime-300' : 'accent-sky-300'}`}
            />
            <div className="mt-0 flex justify-end text-[8px] font-bold uppercase tracking-[0.15em] text-white/25">
              <span>{Math.floor(progress)}%</span>
            </div>
          </div>

          <div className="mt-1.5 flex items-center gap-2 border-t border-white/[0.07] pt-1.5">
            <Volume2 size={13} className="shrink-0 text-white/45" />
            <input type="range" min="0" max="100" value={deck.volume} onChange={(event) => setDeckVolume(name, Number(event.target.value))} aria-label={`${title} volume`} className={`h-1 w-full cursor-pointer ${primary ? 'accent-lime-300' : 'accent-sky-300'}`} />
            <span className="w-9 text-right font-mono text-[11px] tabular-nums text-white/60">{deck.volume}%</span>
            <button
              type="button"
              onClick={() => setDeckLoop(name, !deck.loop)}
              aria-pressed={deck.loop}
              className={`flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2 text-[8px] font-bold uppercase tracking-wider transition ${deck.loop ? 'border-lime-300/30 bg-lime-300/10 text-lime-300' : 'border-white/10 text-white/40 hover:text-white/70'}`}
            >
              <Repeat2 size={11} /> Loop {deck.loop && <Check size={10} />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
