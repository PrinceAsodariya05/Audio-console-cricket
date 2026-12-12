import { AlertTriangle, AudioWaveform, CircleDot, RadioTower } from 'lucide-react';
import BackgroundDeck from './components/BackgroundDeck.jsx';
import Soundboard from './components/Soundboard.jsx';
import TopControlBar from './components/TopControlBar.jsx';
import { useAudioConsole } from './context/AudioConsoleContext.jsx';

export default function App() {
  const { error, clearError } = useAudioConsole();

  return (
    <div className="min-h-screen bg-[#101411] text-white selection:bg-lime-300/30">
      <TopControlBar />
      <main className="mx-auto max-w-[1600px] px-4 pb-2 pt-2 sm:px-6 lg:px-5">
        {error && (
          <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-red-300/20 bg-red-400/10 px-4 py-2 text-sm text-red-200">
            <span className="flex items-center gap-2"><AlertTriangle size={16} />{error}</span>
            <button type="button" onClick={clearError} className="rounded px-2 py-1 text-xs font-bold uppercase tracking-wider text-red-100/70 hover:bg-white/10">Dismiss</button>
          </div>
        )}

        <div className="mb-1.5 flex items-center justify-between gap-4">
          <h2 className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/70">Background music decks</h2>
          <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-white/40 sm:flex">
            <CircleDot size={11} className="text-lime-300" /> Dual-channel
            <span className="mx-1 h-3 w-px bg-white/10" />
            <RadioTower size={12} /> Live ready
          </div>
        </div>

        <section className="mb-2 grid grid-cols-1 gap-2 md:grid-cols-2" aria-label="Background music decks">
          <BackgroundDeck name="deckA" title="Deck A — Main Music" subtitle="Main bed · Local file or YouTube" primary />
          <BackgroundDeck name="deckB" title="Deck B — Secondary / Ambience" subtitle="Secondary bed · Local file or YouTube" />
        </section>

        <div className="mb-2 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.2em] text-white/35">
          <AudioWaveform size={12} className="text-amber-300" />
          Match soundboard
        </div>
        <Soundboard />
      </main>
    </div>
  );
}
