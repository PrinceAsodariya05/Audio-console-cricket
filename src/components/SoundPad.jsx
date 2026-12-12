import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, FileAudio2, GripVertical, Pause, Play, RotateCcw, Square, Upload } from 'lucide-react';
import { useAudioConsole } from '../context/AudioConsoleContext.jsx';

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export default function SoundPad({ pad, index, padCount, onDragStart, onDragEnd, onDrop, isDragging, onMove }) {
  const { padPlayback, triggerPad, loadPadFile, updatePad, setPadPaused, remoteRole } = useAudioConsole();
  const playback = padPlayback[pad.id] || {};
  const [fileError, setFileError] = useState('');
  const progress = playback.duration > 0 ? (playback.currentTime / playback.duration) * 100 : 0;
  const shortcut = index < 5
    ? `${index + 1} / ${['Q', 'W', 'E', 'R', 'T'][index]}`
    : index === 5 ? '6' : pad.hotkey;

  const onFileChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      setFileError('');
      try {
        loadPadFile(pad.id, file);
      } catch (error) {
        setFileError(error.message);
      }
    }
    event.target.value = '';
  };

  const onTrigger = () => {
    triggerPad(pad.id);
  };

  return (
    <article
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => onDrop(event, pad.id)}
      className={`group relative rounded-2xl border bg-[#171c18] p-2 transition ${isDragging ? 'scale-[0.98] opacity-45' : ''} ${!playback.paused && playback.loaded ? 'border-lime-300/45 shadow-[0_0_25px_rgba(182,243,107,0.08)]' : 'border-white/10 hover:border-white/20'}`}
    >
      <button
        type="button"
        onClick={onTrigger}
        disabled={!playback.loaded}
        className="relative flex h-[4.4rem] w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-white/[0.06] bg-gradient-to-br from-[#252d26] to-[#1b211c] px-3 py-2 text-center transition hover:from-[#2b352c] hover:to-[#202820] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-55"
      >
        <span className={`absolute left-2 top-2 rounded px-1.5 py-0.5 font-mono text-[8px] font-bold ${shortcut ? 'bg-black/30 text-white/50' : 'hidden'}`}>{shortcut}</span>
        <span className={`absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-md ${!playback.paused && playback.loaded ? 'bg-lime-300 text-[#15200d]' : 'bg-lime-300/10 text-lime-300'}`}>
          {!playback.paused && playback.loaded ? <ActivityIcon /> : <Play size={11} fill="currentColor" />}
        </span>
        <span className="max-w-full truncate text-sm font-black tracking-[0.16em] text-white">{pad.label || 'SOUND'}</span>
        <span className="mt-1 flex max-w-full items-center gap-1 truncate text-[9px] text-white/40">
          <FileAudio2 size={11} className="shrink-0" />
          <span className="truncate">{playback.fileName || 'No clip loaded'}</span>
        </span>
        {playback.duration > 0 && (
          <span className="absolute bottom-1 right-2 font-mono text-[8px] tabular-nums text-lime-300/80">
            {formatTime(Math.max(0, playback.duration - playback.currentTime))} remaining
          </span>
        )}
      </button>

      <div className="mt-1 flex items-center gap-1">
        <button
          type="button"
          disabled={!playback.loaded}
          onClick={() => setPadPaused(pad.id, !playback.paused)}
          aria-label={playback.paused ? `Resume ${pad.label}` : `Pause ${pad.label}`}
          title={playback.paused ? 'Resume from paused position' : 'Pause this clip'}
          className="flex h-6 flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] text-[8px] font-bold uppercase tracking-wider text-white/55 transition hover:border-lime-300/25 hover:text-lime-200 disabled:cursor-not-allowed disabled:opacity-30"
        >
          {playback.paused ? <Play size={10} fill="currentColor" /> : <Pause size={10} fill="currentColor" />}
          {playback.paused ? 'Resume' : 'Pause'}
        </button>
        <button
          type="button"
          onClick={() => onMove(pad.id, -1)}
          disabled={index === 0}
          aria-label={`Move ${pad.label} left`}
          title="Move left"
          className="grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-white/10 text-white/35 transition hover:border-lime-300/25 hover:text-lime-200 disabled:cursor-not-allowed disabled:opacity-20"
        >
          <ArrowLeft size={12} />
        </button>
        <button
          type="button"
          onClick={() => onMove(pad.id, 1)}
          disabled={index === padCount - 1}
          aria-label={`Move ${pad.label} right`}
          title="Move right"
          className="grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-white/10 text-white/35 transition hover:border-lime-300/25 hover:text-lime-200 disabled:cursor-not-allowed disabled:opacity-20"
        >
          <ArrowRight size={12} />
        </button>
        <button
          type="button"
          draggable
          onDragStart={(event) => onDragStart(event, pad.id)}
          onDragEnd={onDragEnd}
          aria-label={`Drag ${pad.label} to rearrange`}
          title="Drag to rearrange"
          className="grid h-6 w-6 shrink-0 cursor-grab place-items-center rounded-lg border border-white/10 text-white/35 transition hover:border-lime-300/25 hover:text-lime-200 active:cursor-grabbing"
        >
          <GripVertical size={13} />
        </button>
      </div>

      <div className="mt-1 h-0.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-lime-300 transition-[width] duration-100" style={{ width: `${Math.min(100, progress)}%` }} />
      </div>

      {remoteRole !== 'controller' && <label className="mt-1.5 flex min-h-6 cursor-pointer items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 text-[8px] font-bold uppercase tracking-[0.11em] text-white/60 transition hover:border-lime-300/25 hover:text-lime-200">
        <Upload size={10} /> Load clip
        <input className="sr-only" type="file" accept=".mp3,.wav,.ogg,.m4a,audio/*" onChange={onFileChange} />
      </label>}
      {fileError && <p role="alert" className="mt-2 text-[10px] text-red-300">{fileError}</p>}

      <div className="mt-1.5 flex items-center gap-1.5">
        <input
          className="h-6 min-w-0 flex-1 rounded-lg border border-white/10 bg-black/20 px-2 text-[9px] font-bold tracking-wider text-white outline-none focus:border-lime-300/40"
          value={pad.label}
          onChange={(event) => updatePad(pad.id, { label: event.target.value.toUpperCase() })}
          aria-label="Pad label"
        />
        <button
          type="button"
          onClick={() => updatePad(pad.id, { mode: pad.mode === 'stop' ? 'restart' : 'stop' })}
          aria-label={pad.mode === 'stop' ? 'Set click to restart' : 'Set click to stop'}
          title={pad.mode === 'stop' ? 'Click to stop' : 'Click to restart'}
          className={`flex h-6 shrink-0 items-center gap-1 rounded-lg border px-1 text-[8px] font-bold uppercase tracking-wider ${pad.mode === 'stop' ? 'border-amber-300/30 bg-amber-300/10 text-amber-200' : 'border-white/10 text-white/35 hover:text-white/70'}`}
        >
          {pad.mode === 'stop' ? <Square size={11} /> : <RotateCcw size={11} />}
          {pad.mode === 'stop' ? 'Stop' : 'Restart'}
        </button>
      </div>
      <label className="mt-1 flex cursor-pointer items-center gap-1 px-1 text-[8px] font-medium text-white/45">
        <input type="checkbox" checked={pad.loop} onChange={(event) => updatePad(pad.id, { loop: event.target.checked })} className="accent-lime-300" />
        Loop clip
        {pad.loop && <Check size={11} className="text-lime-300" />}
      </label>
    </article>
  );
}

function ActivityIcon() {
  return <span className="h-3 w-3 animate-pulse rounded-full bg-[#18220f]" aria-hidden="true" />;
}
