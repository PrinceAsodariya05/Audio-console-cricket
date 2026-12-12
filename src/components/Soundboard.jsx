import { useState } from 'react';
import { Plus, Volume2, Zap } from 'lucide-react';
import { useAudioConsole } from '../context/AudioConsoleContext.jsx';
import SoundPad from './SoundPad.jsx';

export default function Soundboard() {
  const { pads, addCustomPad, reorderPads, movePad, padVolume, setPadVolume } = useAudioConsole();
  const [draggedPadId, setDraggedPadId] = useState('');

  const handleDragStart = (event, padId) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', padId);
    setDraggedPadId(padId);
  };

  const handleDrop = (event, targetId) => {
    event.preventDefault();
    const sourceId = event.dataTransfer.getData('text/plain') || draggedPadId;
    reorderPads(sourceId, targetId);
    setDraggedPadId('');
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141815] p-2.5 shadow-xl shadow-black/20 sm:p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-amber-300">
            <Zap size={11} /> Match event triggers
          </p>
          <h2 className="mt-0.5 text-sm font-black tracking-tight text-white">SOUNDBOARD</h2>
          <p className="text-[9px] text-white/40">Drag grip or use arrows to reorder · Click pad or use shortcut key</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <label className="flex min-h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-black/20 px-2">
            <Volume2 size={12} className="text-lime-300" />
            <span className="text-[8px] font-bold uppercase tracking-wider text-white/50">Pads</span>
            <input
              type="range"
              min="0"
              max="100"
              value={padVolume}
              onChange={(event) => setPadVolume(event.target.value)}
              aria-label="Overall soundboard volume"
              className="w-16 accent-lime-300 sm:w-20"
            />
            <span className="w-7 text-right font-mono text-[9px] tabular-nums text-white/70">{padVolume}%</span>
          </label>
          <button
            type="button"
            onClick={addCustomPad}
            className="flex min-h-8 items-center gap-1 rounded-lg border border-lime-300/25 bg-lime-300/10 px-2.5 text-[8px] font-black uppercase tracking-[0.1em] text-lime-200 transition hover:bg-lime-300/15"
          >
            <Plus size={12} strokeWidth={2.5} /> Add Pad
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5 xl:grid-cols-6">
        {pads.map((pad, index) => (
          <SoundPad
            key={pad.id}
            pad={pad}
            index={index}
            padCount={pads.length}
            onMove={movePad}
            isDragging={draggedPadId === pad.id}
            onDragStart={handleDragStart}
            onDragEnd={() => setDraggedPadId('')}
            onDrop={handleDrop}
          />
        ))}
      </div>
    </section>
  );
}
