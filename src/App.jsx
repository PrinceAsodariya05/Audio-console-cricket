import { AlertTriangle } from 'lucide-react';
import BackgroundDeck from './components/BackgroundDeck.jsx';
import RemoteAccess from './components/RemoteAccess.jsx';
import Soundboard from './components/Soundboard.jsx';
import TopControlBar from './components/TopControlBar.jsx';
import { useAudioConsole } from './context/AudioConsoleContext.jsx';

export default function App() {
  const { error, clearError, remoteRole } = useAudioConsole();

  return (
    <>
      <div className={remoteRole ? 'hidden' : ''} aria-hidden={Boolean(remoteRole)}>
        <RemoteAccess />
        {error && (
          <div role="alert" className="fixed bottom-4 left-4 right-4 z-50 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-lg border border-red-300/20 bg-[#241513] px-4 py-3 text-sm text-red-100 shadow-xl">
            <span className="flex items-center gap-2"><AlertTriangle size={16} />{error}</span>
            <button type="button" onClick={clearError} className="rounded px-2 py-1 text-xs font-bold uppercase tracking-wider text-red-100/70 hover:bg-white/10">Dismiss</button>
          </div>
        )}
      </div>
      <div className={remoteRole ? '' : 'hidden'}>
        <div className="min-h-screen bg-[#101411] text-white selection:bg-lime-300/30">
          <TopControlBar />
          <main className="mx-auto max-w-[1600px] px-4 pb-2 pt-2 sm:px-6 lg:px-5">
            {error && (
              <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-red-300/20 bg-red-400/10 px-4 py-2 text-sm text-red-200">
                <span className="flex items-center gap-2"><AlertTriangle size={16} />{error}</span>
                <button type="button" onClick={clearError} className="rounded px-2 py-1 text-xs font-bold uppercase tracking-wider text-red-100/70 hover:bg-white/10">Dismiss</button>
              </div>
            )}

            <section className="mb-2 grid grid-cols-1 gap-2 md:grid-cols-2" aria-label="Background music decks">
              <BackgroundDeck name="deckA" title="Deck A — Main Music" subtitle="Main bed · Local file or YouTube" primary />
              <BackgroundDeck name="deckB" title="Deck B — Secondary / Ambience" subtitle="Secondary bed · Local file or YouTube" />
            </section>

            <Soundboard />
          </main>
        </div>
      </div>
    </>
  );
}
