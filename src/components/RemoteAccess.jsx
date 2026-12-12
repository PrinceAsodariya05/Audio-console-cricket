import { useState } from 'react';
import { Link2, Radio, Signal, SignalHigh } from 'lucide-react';
import { useAudioConsole } from '../context/AudioConsoleContext.jsx';

export default function RemoteAccess() {
  const { joinRemote } = useAudioConsole();
  const [code, setCode] = useState('');

  const joinController = (event) => {
    event.preventDefault();
    joinRemote('controller', code);
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-5 py-10 text-white">
      <header className="mb-10 flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-lg bg-lime-300 text-[#17200e]">
          <Radio size={22} strokeWidth={2.5} />
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-lime-300">Live match operations</p>
          <h1 className="mt-1 text-xl font-black tracking-[0.08em]">CRICKET AUDIO CONSOLE</h1>
        </div>
      </header>

      <div className="grid gap-8 border-y border-white/10 py-8 md:grid-cols-2 md:gap-12">
        <section>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-lime-300">
            <SignalHigh size={15} /> Host · ID 1
          </p>
          <p className="mt-3 max-w-sm text-sm leading-6 text-white/55">Start the audio console and share its session code with the controller.</p>
          <button
            type="button"
            onClick={() => joinRemote('host')}
            className="mt-6 flex min-h-11 items-center gap-2 rounded-lg bg-lime-300 px-4 text-xs font-black uppercase tracking-[0.12em] text-[#15200d] transition hover:bg-lime-200"
          >
            <Radio size={16} /> Start host session
          </button>
        </section>

        <section className="border-t border-white/10 pt-7 md:border-l md:border-t-0 md:pl-10 md:pt-0">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-sky-200">
            <Signal size={15} /> Host controller · ID 2
          </p>
          <form onSubmit={joinController} className="mt-5">
            <label htmlFor="session-code" className="mb-2 block text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">Host session code</label>
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <Link2 size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35" />
                <input
                  id="session-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value.toUpperCase())}
                  maxLength={12}
                  autoComplete="off"
                  required
                  className="h-11 w-full rounded-lg border border-white/10 bg-[#0c100d] pl-9 pr-3 font-mono text-sm tracking-[0.12em] text-white outline-none focus:border-sky-200/50"
                />
              </div>
              <button type="submit" className="flex min-h-11 items-center gap-2 rounded-lg border border-sky-200/25 bg-sky-200/10 px-4 text-xs font-black uppercase tracking-[0.1em] text-sky-100 transition hover:bg-sky-200/15">
                Join <Signal size={14} />
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}