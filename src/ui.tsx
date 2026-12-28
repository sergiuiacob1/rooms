import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { errorText } from './api';

/** Bottom sheet on phones, centered dialog on wider screens. Mount to open. */
export function Sheet(props: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        props.onClose();
      }}
      onMouseDown={(e) => e.target === e.currentTarget && props.onClose()}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-3xl bg-white text-ink sm:m-auto sm:max-w-md sm:rounded-3xl"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <header className="flex shrink-0 items-center gap-2 py-3 pr-3 pl-5">
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-xl font-bold">
            {props.title}
          </h2>
          <button type="button" className="icon-btn" onClick={props.onClose} aria-label="Închide">
            <X />
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {props.children}
        </div>
      </div>
    </dialog>
  );
}

export function Field(props: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-semibold">
        {props.label}
        {props.hint && <span className="font-normal text-soft"> ({props.hint})</span>}
      </span>
      {props.children}
    </label>
  );
}

/** Runs one save at a time and shows its error next to the button. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const onSubmit = (action: () => Promise<unknown>) => (e: FormEvent) => {
    e.preventDefault();
    void run(action);
  };
  return { busy, error, run, onSubmit };
}

export const ErrorNote = ({ text }: { text: string }) =>
  text ? (
    <p role="alert" className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-sm font-medium text-danger">
      {text}
    </p>
  ) : null;

/** Delete button that asks once, in place, spelling out what will happen. */
export function DeleteButton(props: {
  label: string;
  question: string;
  busy: boolean;
  onConfirm: () => void;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button
        type="button"
        className="h-11 w-full rounded-xl text-base font-semibold text-danger hover:bg-danger/5"
        onClick={() => setAsking(true)}
      >
        {props.label}
      </button>
    );
  return (
    <div className="rounded-2xl border border-danger/30 p-4">
      <p className="mb-3 text-sm">{props.question}</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-plain" onClick={() => setAsking(false)}>
          Renunță
        </button>
        <button type="button" className="btn btn-danger" disabled={props.busy} onClick={props.onConfirm}>
          Șterge
        </button>
      </div>
    </div>
  );
}

export function Stepper(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const [text, setText] = useState(String(props.value));
  useEffect(() => setText(String(props.value)), [props.value]);
  const set = (n: number) => props.onChange(Math.min(props.max, Math.max(props.min, n)));
  const button = 'h-12 w-12 shrink-0 rounded-xl border border-line bg-white text-xl font-semibold disabled:opacity-40';
  return (
    <div role="group" aria-label={props.label}>
      <span className="mb-1.5 block text-sm font-semibold">{props.label}</span>
      <div className="flex gap-1.5">
        <button type="button" className={button} aria-label="Mai puțin" disabled={props.value <= props.min} onClick={() => set(props.value - 1)}>
          −
        </button>
        <input
          className="field px-1 text-center font-semibold tabular-nums"
          inputMode="numeric"
          aria-label={props.label}
          value={text}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
            setText(digits);
            const n = Number(digits);
            if (digits && n >= props.min && n <= props.max) props.onChange(n);
          }}
          onBlur={() => {
            if (text) set(Number(text));
            setText(String(Math.min(props.max, Math.max(props.min, Number(text || props.value)))));
          }}
        />
        <button type="button" className={button} aria-label="Mai mult" disabled={props.value >= props.max} onClick={() => set(props.value + 1)}>
          +
        </button>
      </div>
    </div>
  );
}

export const Empty = (props: { title: string; text: string; children?: ReactNode }) => (
  <div className="mx-auto flex max-w-sm flex-col items-center px-4 py-14 text-center">
    <p className="text-lg font-bold">{props.title}</p>
    <p className="mt-1 mb-5 text-soft">{props.text}</p>
    {props.children}
  </div>
);
