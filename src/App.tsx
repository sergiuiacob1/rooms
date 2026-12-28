import type { Session } from '@supabase/supabase-js';
import { BedDouble, FileDown, LogOut, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from './api';
import { buildingViews, count, type Data } from './domain';
import { People } from './People';
import type { PdfOrder } from './pdf';
import { Rooms } from './Rooms';
import { ErrorNote, Field, Sheet, useAction } from './ui';

export function App() {
  const [session, setSession] = useState<Session | null | undefined>();
  useEffect(() => {
    const { data } = api.supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return null;
  return session ? <Main key={session.user.id} /> : <Login />;
}

function Login() {
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, onSubmit } = useAction();
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="mb-5 size-14 rounded-2xl" />
      <h1 className="text-3xl font-bold">Cazare</h1>
      <p className="mt-1 mb-6 text-soft">Conectează-te cu datele primite de la organizator.</p>
      <form className="space-y-4" onSubmit={onSubmit(() => api.signIn(user, password))}>
        <Field label="Utilizator">
          <input className="field" required autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={user} onChange={(e) => setUser(e.target.value)} />
        </Field>
        <Field label="Parolă">
          <input className="field" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <ErrorNote text={error} />
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? 'Se conectează…' : 'Conectează-te'}
        </button>
      </form>
    </main>
  );
}

/** Shared data, kept fresh by realtime events and re-read when the app regains focus. */
function useData() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const latest = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++latest.current;
    try {
      const next = await api.load();
      // A slower, older response must not replace a newer one.
      if (id !== latest.current) return;
      setData(next);
      setError('');
    } catch (e) {
      if (id === latest.current) setError(api.errorText(e));
    }
  }, []);
  useEffect(() => {
    let timer: number | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = window.setTimeout(refresh, 150);
    };
    const onVisible = () => document.visibilityState === 'visible' && soon();
    void refresh();
    const stop = api.onChange(soon);
    const poll = window.setInterval(onVisible, 30_000);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', soon);
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
      stop();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', soon);
    };
  }, [refresh]);
  return { data, error, refresh };
}

const TABS = [
  { id: 'people', label: 'Persoane', Icon: Users },
  { id: 'rooms', label: 'Camere', Icon: BedDouble },
] as const;
type Tab = (typeof TABS)[number]['id'];

function Main() {
  const { data, error, refresh } = useData();
  const [tab, setTab] = useState<Tab>(location.hash === '#rooms' ? 'rooms' : 'people');
  const [exporting, setExporting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const buildings = useMemo(() => (data ? buildingViews(data) : []), [data]);

  function choose(t: Tab) {
    setTab(t);
    history.replaceState(null, '', t === 'rooms' ? '#rooms' : location.pathname);
    scrollTo(0, 0);
  }

  const places = buildings.reduce((s, b) => s + b.places, 0);
  const placed = data?.people.filter((p) => p.room_id).length ?? 0;
  const total = data?.people.length ?? 0;

  return (
    <div className="min-h-dvh pb-24 sm:pb-10">
      <header className="sticky top-0 z-10 border-b border-line bg-white pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-1 pr-2 pl-4">
          <h1 className="text-xl font-bold">Cazare</h1>
          <nav aria-label="Secțiuni" className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-2 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] sm:static sm:ml-6 sm:flex sm:gap-1 sm:border-0 sm:pb-0">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                aria-current={tab === id ? 'page' : undefined}
                onClick={() => choose(id)}
                className={`flex h-16 flex-col items-center justify-center gap-0.5 text-sm font-semibold sm:h-10 sm:flex-row sm:gap-2 sm:rounded-xl sm:px-4 sm:text-base ${
                  tab === id ? 'text-brand sm:bg-brand-tint sm:text-brand-dark' : 'text-soft'
                }`}
              >
                <Icon size={22} aria-hidden /> {label}
              </button>
            ))}
          </nav>
          <button className="ml-auto flex h-11 items-center gap-2 rounded-xl px-3 font-semibold text-brand hover:bg-brand-tint disabled:opacity-50" disabled={!total} onClick={() => setExporting(true)}>
            <FileDown size={20} aria-hidden /> PDF
          </button>
          <button className="icon-btn" aria-label="Deconectare" onClick={() => setLeaving(true)}>
            <LogOut size={20} />
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pt-4">
        {error && (
          <div className="mb-4">
            <ErrorNote text={error} />
          </div>
        )}
        {!data ? (
          !error && <p className="py-16 text-center text-soft">Se încarcă…</p>
        ) : (
          <>
            {total > 0 && (
              <p className="mb-3 text-soft">
                <strong className="text-ink">{placed}</strong> din {count(total, 'persoană are', 'persoane au')} cameră,{' '}
                {count(places - placed, 'loc liber', 'locuri libere')}
              </p>
            )}
            {tab === 'people' ? (
              <People data={data} buildings={buildings} refresh={refresh} />
            ) : (
              <Rooms data={data} buildings={buildings} refresh={refresh} />
            )}
          </>
        )}
      </main>
      {exporting && data && <ExportSheet data={data} onClose={() => setExporting(false)} />}
      {leaving && (
        <Sheet title="Te deconectezi?" onClose={() => setLeaving(false)}>
          <p className="mb-4 text-soft">Vei avea nevoie din nou de utilizator și parolă pe acest dispozitiv.</p>
          <button className="btn btn-primary w-full" onClick={() => void api.signOut()}>
            Deconectează-mă
          </button>
        </Sheet>
      )}
    </div>
  );
}

function ExportSheet({ data, onClose }: { data: Data; onClose: () => void }) {
  const { busy, error, run } = useAction();
  const options: [PdfOrder, string, string][] = [
    ['name', 'Listă alfabetică', 'Fiecare persoană, cu clădirea și camera ei'],
    ['room', 'Pe clădiri și camere', 'Fiecare cameră, cu persoanele cazate în ea'],
  ];
  return (
    <Sheet title="Descarcă PDF (A4)" onClose={onClose}>
      <div className="space-y-3">
        {options.map(([order, title, text]) => (
          <button
            key={order}
            disabled={busy}
            className="flex w-full items-center gap-3 rounded-2xl border border-line p-4 text-left hover:bg-page disabled:opacity-55"
            onClick={() =>
              run(async () => {
                const { exportPdf } = await import('./pdf');
                await exportPdf(data, order);
                onClose();
              })
            }
          >
            <FileDown className="shrink-0 text-brand" aria-hidden />
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm text-soft">{text}</span>
            </span>
          </button>
        ))}
        <ErrorNote text={error} />
      </div>
    </Sheet>
  );
}
