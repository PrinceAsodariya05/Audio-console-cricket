import { useEffect } from 'react';
import { Activity, CircleStop, Mic, MicOff, Radio } from 'lucide-react';
import { useAudioConsole } from '../context/AudioConsoleContext.jsx';

function isTypingTarget(target) {
  return target instanceof HTMLElement
    && (target.isContentEditable || target.matches('input, textarea, select, [contenteditable="true"]'));
}

export default function TopControlBar() {
  const {
    pauseAll,
    micActive,
    setMicActive,
    duckReductionPercent,
    setDuckReductionPercent,
    remoteRole,
    remoteStatus,
    remoteCode,
    disconnectRemote,
  } = useAudioConsole();

  useEffect(() => {
    const handleShortcut = (event) => {
      if (isTypingTarget(event.target) || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;

      if (event.code === 'Space') {
        event.preventDefault();
        pauseAll();
      } else if (event.key.toLowerCase() === 'm' || event.key === 'F1') {
        event.preventDefault();
        setMicActive(!micActive);
      }
    };

    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [micActive, pauseAll, setMicActive]);

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#101411]/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-4 py-1.5 sm:px-5 lg:flex-nowrap lg:px-5 lg:py-1">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-lime-300 text-[#17200e] shadow-[0_0_24px_rgba(182,243,107,0.18)]">
            <Radio size={19} strokeWidth={2.5} />
          </div>
          <div>
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.3em] text-lime-300">
              <Activity size={12} /> Live match operations
            </div>
            <h1 className="mt-0.5 text-base font-black tracking-[0.1em] text-white sm:text-lg">CRICKET AUDIO CONSOLE</h1>
          </div>
        </div>

        <div className="flex flex-1 flex-wrap items-center justify-end gap-2 lg:flex-nowrap">
          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
            <span className={`h-2 w-2 rounded-full ${remoteStatus === 'connected' ? 'bg-lime-300' : remoteStatus === 'error' ? 'bg-red-300' : 'bg-amber-300'}`} />
            <span className="text-[9px] font-black uppercase tracking-[0.1em] text-white/65">
              {remoteRole === 'host' ? `HOST ID 1 · ${remoteCode}` : 'CONTROLLER ID 2'}
              <span className="ml-1.5 text-white/35">{remoteStatus}</span>
            </span>
            <button type="button" onClick={disconnectRemote} className="ml-1 rounded px-1.5 py-1 text-[8px] font-bold uppercase tracking-wider text-white/40 hover:bg-white/10 hover:text-white" aria-label="Disconnect remote session">
              Exit
            </button>
          </div>
          <div className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 ${micActive ? 'border-lime-300/50 bg-lime-300/10' : 'border-white/10 bg-white/[0.03]'}`}>
            <button
              type="button"
              onClick={() => setMicActive(!micActive)}
              aria-pressed={micActive}
              className={`flex min-h-9 items-center gap-1.5 rounded-md px-3 text-[10px] font-black tracking-[0.1em] transition ${micActive ? 'bg-lime-300 text-[#15200d] shadow-[0_0_20px_rgba(182,243,107,0.22)]' : 'bg-white/10 text-white hover:bg-white/15'}`}
            >
              {micActive ? <Mic size={17} /> : <MicOff size={17} />}
              {micActive ? `MIC ON — DUCKED -${duckReductionPercent}%` : 'MIC OFF'}
              <kbd className={`ml-1 rounded px-1.5 py-1 text-[9px] ${micActive ? 'bg-black/10' : 'bg-black/30 text-white/60'}`}>M</kbd>
            </button>
            <label className="flex items-center gap-2 text-xs font-semibold text-white/65">
              <span className="hidden sm:inline">DUCK</span>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={duckReductionPercent}
                onChange={(event) => setDuckReductionPercent(event.target.value)}
                aria-label="Microphone duck reduction percentage"
                className="w-12 rounded-md border border-white/10 bg-[#0c100d] px-1.5 py-1.5 text-center font-mono text-xs text-white outline-none focus:border-lime-300/60"
              />
              <span className="text-white/40">%</span>
              <input
                type="range"
                min="0"
                max="100"
                value={duckReductionPercent}
                onChange={(event) => setDuckReductionPercent(event.target.value)}
                aria-label="Adjust microphone duck reduction"
                className="hidden w-20 accent-lime-300 xl:block"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={pauseAll}
            className="flex min-h-11 items-center gap-2 rounded-lg border border-red-300/30 bg-red-500 px-4 text-[10px] font-black tracking-[0.14em] text-white shadow-[0_5px_25px_rgba(239,68,68,0.18)] transition hover:bg-red-400 active:translate-y-px"
          >
            <CircleStop size={19} strokeWidth={2.5} />
            PAUSE ALL
            <kbd className="ml-1 hidden rounded bg-black/20 px-1.5 py-1 text-[9px] text-white/75 sm:inline">SPACE</kbd>
          </button>
        </div>
      </div>
    </header>
  );
}
