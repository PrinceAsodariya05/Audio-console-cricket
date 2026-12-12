import { Plus, Zap } from 'lucide-react';
import { useAudioConsole } from '../context/AudioConsoleContext.jsx';
import SoundPad from './SoundPad.jsx';

export default function Soundboard() {
  const { pads, addCustomPad } = useAudioConsole();

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141815] p-2.5 shadow-xl shadow-black/20 sm:p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-amber-300">
            <Zap size={11} /> Match event triggers
          </p>
          <h2 className="mt-0.5 text-sm font-black tracking-tight text-white">SOUNDBOARD</h2>
          <p className="text-[9px] text-white/40">Click pad or press shortcut key</p>
        </div>
        <button
          type="button"
          onClick={addCustomPad}
          className="flex min-h-8 items-center gap-1 rounded-lg border border-lime-300/25 bg-lime-300/10 px-2.5 text-[8px] font-black uppercase tracking-[0.1em] text-lime-200 transition hover:bg-lime-300/15"
        >
          <Plus size={12} strokeWidth={2.5} /> Add Pad
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5 xl:grid-cols-6">
        {pads.map((pad, index) => <SoundPad key={pad.id} pad={pad} index={index} />)}
      </div>
    </section>
  );
}
