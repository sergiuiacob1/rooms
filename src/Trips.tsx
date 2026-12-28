import { Check, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import * as api from './api';
import { count, type AllData, type Trip } from './domain';
import { DeleteButton, ErrorNote, Field, Sheet, useAction } from './ui';

/** Dropdown behind the header title: switch, add, rename or delete an allocation. */
export function Trips(props: {
  all: AllData;
  current: string | undefined;
  onChoose: (id: string) => void;
  refresh: () => Promise<void>;
  onClose: () => void;
}) {
  const { all, current, onChoose, onClose } = props;
  const [editing, setEditing] = useState<Trip | 'new' | null>(all.trips.length ? null : 'new');
  if (editing) return <TripForm {...props} trip={editing === 'new' ? null : editing} />;
  return (
    <Sheet title="Alocări" onClose={onClose}>
      <ul className="mb-4 divide-y divide-line overflow-hidden rounded-2xl border border-line">
        {all.trips.map((t) => (
          <li key={t.id} className="flex items-center pr-1.5">
            <button
              aria-current={t.id === current}
              className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left hover:bg-page"
              onClick={() => {
                onChoose(t.id);
                onClose();
              }}
            >
              <span className="min-w-0 flex-1">
                <span className="block font-semibold break-words">{t.name}</span>
                <span className="block text-sm text-soft">
                  {count(all.people.filter((p) => p.trip_id === t.id).length, 'persoană', 'persoane')},{' '}
                  {count(all.buildings.filter((b) => b.trip_id === t.id).length, 'clădire', 'clădiri')}
                </span>
              </span>
              {t.id === current && <Check className="shrink-0 text-brand" aria-label="Alocarea curentă" />}
            </button>
            <button className="icon-btn" aria-label={`Modifică alocarea ${t.name}`} onClick={() => setEditing(t)}>
              <Pencil size={18} />
            </button>
          </li>
        ))}
      </ul>
      <button className="btn btn-primary w-full" onClick={() => setEditing('new')}>
        <Plus size={20} /> Alocare nouă
      </button>
    </Sheet>
  );
}

function TripForm(props: Parameters<typeof Trips>[0] & { trip: Trip | null }) {
  const { trip, all, refresh, onChoose, onClose } = props;
  const [name, setName] = useState(trip?.name ?? '');
  const { busy, error, run, onSubmit } = useAction();
  return (
    <Sheet title={trip ? 'Modifică alocarea' : 'Alocare nouă'} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={onSubmit(async () => {
          if (trip) await api.renameTrip(trip.id, name.trim());
          else onChoose(await api.addTrip(name.trim()));
          await refresh();
          onClose();
        })}
      >
        <Field label="Nume">
          <input className="field" required autoFocus maxLength={120} autoComplete="off" placeholder="Destinație, lună și an" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        {!trip && <p className="text-sm text-soft">Fiecare alocare are propriile persoane, clădiri și camere.</p>}
        <ErrorNote text={error} />
        <button className="btn btn-primary w-full" disabled={busy || !name.trim()}>
          Salvează
        </button>
        {trip && (
          <DeleteButton
            label="Șterge alocarea"
            question={`Se șterg definitiv ${trip.name}, cu ${count(all.people.filter((p) => p.trip_id === trip.id).length, 'persoană', 'persoane')} și ${count(all.buildings.filter((b) => b.trip_id === trip.id).length, 'clădire', 'clădiri')}. Nu se poate recupera.`}
            busy={busy}
            onConfirm={() =>
              run(async () => {
                await api.deleteTrip(trip.id);
                await refresh();
                onClose();
              })
            }
          />
        )}
      </form>
    </Sheet>
  );
}
