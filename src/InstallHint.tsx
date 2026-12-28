import { Share, SquarePlus } from 'lucide-react';
import { useState } from 'react';
import { Sheet } from './ui';

const KEY = 'rooms.install-hint';
const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
const isInstalled = () => matchMedia('(display-mode: standalone)').matches;

/** iOS has no install prompt of its own, so explain the steps once, after the first login. */
export function InstallHint() {
  const [show, setShow] = useState(() => isIos() && !isInstalled() && !localStorage.getItem(KEY));
  if (!show) return null;
  const close = () => {
    localStorage.setItem(KEY, '1');
    setShow(false);
  };
  const step = 'flex items-center gap-3 rounded-2xl bg-page p-3.5';
  return (
    <Sheet title="Adaugă aplicația pe ecran" onClose={close}>
      <p className="mb-4 text-soft">O deschizi apoi direct de pe ecranul telefonului, ca pe orice aplicație.</p>
      <ol className="mb-4 space-y-2">
        <li className={step}>
          <Share className="shrink-0 text-brand" aria-hidden />
          <span>Apasă butonul de partajare al browserului. Dacă nu îl vezi, caută-l în meniul „•••”.</span>
        </li>
        <li className={step}>
          <SquarePlus className="shrink-0 text-brand" aria-hidden />
          <span>Alege „Adaugă la ecranul principal”.</span>
        </li>
      </ol>
      <p className="mb-4 text-sm text-soft">La prima deschidere de pe ecran te conectezi încă o dată.</p>
      <button className="btn btn-primary w-full" onClick={close}>
        Am înțeles
      </button>
    </Sheet>
  );
}
