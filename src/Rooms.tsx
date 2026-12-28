import { Pencil, Plus, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import * as api from './api';
import { byName, count, fold, newRooms, typeName, type BuildingView, type Data, type RoomType, type RoomView } from './domain';
import { ageText, describe, SexBadge } from './People';
import { DeleteButton, Empty, ErrorNote, Field, Sheet, Stepper, useAction } from './ui';

type Open =
  | { kind: 'new-building' }
  | { kind: 'building'; id: string }
  | { kind: 'add-rooms'; id: string }
  | { kind: 'room'; id: string }
  | { kind: 'fill'; id: string };

export function Rooms(props: { data: Data; buildings: BuildingView[]; refresh: () => Promise<void> }) {
  const { data, buildings, refresh } = props;
  const [open, setOpen] = useState<Open | null>(null);
  const onClose = () => setOpen(null);
  const building = open && 'id' in open ? buildings.find((b) => b.id === open.id) : undefined;
  const room = open && 'id' in open ? buildings.flatMap((b) => b.rooms).find((r) => r.id === open.id) : undefined;

  return (
    <section>
      {buildings.length === 0 ? (
        <Empty title="Nicio clădire încă" text="Adaugă o clădire, câte camere are și câte locuri sunt în fiecare.">
          <button className="btn btn-primary" onClick={() => setOpen({ kind: 'new-building' })}>
            <Plus size={20} /> Adaugă clădire
          </button>
        </Empty>
      ) : (
        <>
          <button className="btn btn-primary w-full sm:w-auto" onClick={() => setOpen({ kind: 'new-building' })}>
            <Plus size={20} /> Adaugă clădire
          </button>
          {buildings.map((b) => (
            <section key={b.id} className="mt-6" aria-label={b.name}>
              <header className="mb-2 flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-bold break-words">{b.name}</h2>
                  <p className="text-sm text-soft">
                    {count(b.rooms.length, 'cameră', 'camere')}, {b.taken} din {count(b.places, 'loc ocupat', 'locuri ocupate')}
                  </p>
                </div>
                <button className="icon-btn hover:bg-white" aria-label={`Modifică clădirea ${b.name}`} onClick={() => setOpen({ kind: 'building', id: b.id })}>
                  <Pencil size={20} />
                </button>
              </header>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {b.rooms.map((r) => (
                  <li key={r.id} className="flex flex-col rounded-2xl border border-line bg-white">
                    <div className="flex items-center gap-2 pt-1.5 pr-1.5 pl-4">
                      <h3 className="min-w-0 flex-1 font-bold break-words">{r.name}</h3>
                      <span className={`text-sm font-semibold tabular-nums ${r.free ? 'text-brand' : 'text-soft'}`}>
                        {r.people.length}/{r.capacity}
                      </span>
                      <button className="icon-btn" aria-label={`Modifică ${r.name}, ${b.name}`} onClick={() => setOpen({ kind: 'room', id: r.id })}>
                        <Pencil size={18} />
                      </button>
                    </div>
                    <ul className="px-4">
                      {r.people.map((p) => (
                        <li key={p.id} className="flex items-baseline gap-2 py-1">
                          <span className="min-w-0 flex-1 break-words">{p.name}</span>
                          <span className="shrink-0 text-sm text-soft">{[p.sex, ageText(p)].filter(Boolean).join(', ')}</span>
                        </li>
                      ))}
                    </ul>
                    {r.free > 0 ? (
                      <button
                        className="m-2 mt-auto flex h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-brand hover:bg-brand-tint"
                        onClick={() => setOpen({ kind: 'fill', id: r.id })}
                      >
                        <UserPlus size={18} /> {count(r.free, 'loc liber', 'locuri libere')}
                      </button>
                    ) : (
                      <p className="m-2 mt-auto flex h-11 items-center px-2 text-sm text-soft">Cameră ocupată</p>
                    )}
                  </li>
                ))}
                <li>
                  <button
                    className="flex h-full min-h-14 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-soft/50 font-semibold text-soft hover:bg-white"
                    onClick={() => setOpen({ kind: 'add-rooms', id: b.id })}
                  >
                    <Plus size={18} /> Adaugă camere
                  </button>
                </li>
              </ul>
            </section>
          ))}
        </>
      )}
      {open?.kind === 'new-building' && <NewBuilding refresh={refresh} onClose={onClose} />}
      {open?.kind === 'building' && building && <EditBuilding building={building} refresh={refresh} onClose={onClose} />}
      {open?.kind === 'add-rooms' && building && <AddRooms building={building} refresh={refresh} onClose={onClose} />}
      {open?.kind === 'room' && room && <EditRoom room={room} refresh={refresh} onClose={onClose} />}
      {open?.kind === 'fill' && room && <FillRoom room={room} data={data} refresh={refresh} onClose={onClose} />}
    </section>
  );
}

type FormProps = { refresh: () => Promise<void>; onClose: () => void };

/** One row per room type, e.g. 7 rooms with 2 places and 6 rooms with 3 places. */
function RoomTypes(props: { types: RoomType[]; onChange: (types: RoomType[]) => void }) {
  const { types, onChange } = props;
  const set = (i: number, patch: Partial<RoomType>) =>
    onChange(types.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const add = () => {
    const free = [2, 3, 4, 1, 5, 6].find((c) => !types.some((t) => t.capacity === c)) ?? 2;
    onChange([...types, { capacity: free, n: 1 }]);
  };
  const rooms = types.reduce((s, t) => s + t.n, 0);
  const places = types.reduce((s, t) => s + t.n * t.capacity, 0);
  return (
    <div className="space-y-3">
      {types.map((t, i) => (
        <fieldset key={i} className="rounded-2xl border border-line p-3.5 pt-2" aria-label={`Tip de cameră ${i + 1}`}>
          <div className="mb-1 flex h-11 items-center justify-between">
            <span className="font-bold">{t.capacity <= 4 ? typeName(t.capacity) : `Cameră cu ${count(t.capacity, 'loc', 'locuri')}`}</span>
            {types.length > 1 && (
              <button type="button" className="icon-btn -mr-2" aria-label={`Renunță la tipul ${i + 1}`} onClick={() => onChange(types.filter((_, j) => j !== i))}>
                <X size={20} />
              </button>
            )}
          </div>
          <div className="grid gap-4 min-[360px]:grid-cols-2">
            <Stepper label="Locuri în cameră" value={t.capacity} min={1} max={100} onChange={(capacity) => set(i, { capacity })} />
            <Stepper label="Număr de camere" value={t.n} min={1} max={300} onChange={(n) => set(i, { n })} />
          </div>
        </fieldset>
      ))}
      <button type="button" className="btn btn-plain w-full" onClick={add}>
        <Plus size={20} /> Alt tip de cameră
      </button>
      <p className="text-sm text-soft">
        Total: {count(rooms, 'cameră', 'camere')}, {count(places, 'loc', 'locuri')}. Numele camerelor se pot schimba ulterior.
      </p>
    </div>
  );
}

function NewBuilding({ refresh, onClose }: FormProps) {
  const [name, setName] = useState('');
  const [types, setTypes] = useState<RoomType[]>([{ capacity: 2, n: 5 }]);
  const { busy, error, onSubmit } = useAction();
  return (
    <Sheet title="Clădire nouă" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={onSubmit(async () => {
          await api.addBuilding(name.trim(), newRooms([], types));
          await refresh();
          onClose();
        })}
      >
        <Field label="Nume">
          <input className="field" required autoFocus maxLength={100} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <RoomTypes types={types} onChange={setTypes} />
        <ErrorNote text={error} />
        <button className="btn btn-primary w-full" disabled={busy || !name.trim()}>
          Salvează
        </button>
      </form>
    </Sheet>
  );
}

function EditBuilding({ building, refresh, onClose }: FormProps & { building: BuildingView }) {
  const [name, setName] = useState(building.name);
  const { busy, error, run, onSubmit } = useAction();
  return (
    <Sheet title="Modifică clădirea" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={onSubmit(async () => {
          await api.renameBuilding(building.id, name.trim());
          await refresh();
          onClose();
        })}
      >
        <Field label="Nume">
          <input className="field" required maxLength={100} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <ErrorNote text={error} />
        <button className="btn btn-primary w-full" disabled={busy || !name.trim()}>
          Salvează
        </button>
        <DeleteButton
          label="Șterge clădirea"
          question={
            `Se șterge clădirea cu ${count(building.rooms.length, 'cameră', 'camere')}.` +
            (building.taken ? ` ${count(building.taken, 'persoană rămâne', 'persoane rămân')} în listă, fără cameră.` : '')
          }
          busy={busy}
          onConfirm={() =>
            run(async () => {
              await api.deleteBuilding(building.id);
              await refresh();
              onClose();
            })
          }
        />
      </form>
    </Sheet>
  );
}

function AddRooms({ building, refresh, onClose }: FormProps & { building: BuildingView }) {
  const [types, setTypes] = useState<RoomType[]>([{ capacity: 2, n: 1 }]);
  const { busy, error, onSubmit } = useAction();
  return (
    <Sheet title={`Camere noi în ${building.name}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={onSubmit(async () => {
          await api.addRooms(building.id, newRooms(building.rooms.map((r) => r.name), types));
          await refresh();
          onClose();
        })}
      >
        <RoomTypes types={types} onChange={setTypes} />
        <ErrorNote text={error} />
        <button className="btn btn-primary w-full" disabled={busy}>
          Adaugă
        </button>
      </form>
    </Sheet>
  );
}

function EditRoom({ room, refresh, onClose }: FormProps & { room: RoomView }) {
  const [name, setName] = useState(room.name);
  const [capacity, setCapacity] = useState(room.capacity);
  const { busy, error, run, onSubmit } = useAction();
  return (
    <Sheet title={`Modifică ${room.name}`} onClose={onClose}>
      <div className="space-y-4">
        <form
          id="room-form"
          className="space-y-4"
          onSubmit={onSubmit(async () => {
            await api.updateRoom(room.id, { name: name.trim(), capacity });
            await refresh();
            onClose();
          })}
        >
          <Field label="Nume sau număr">
            <input className="field" required maxLength={60} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Stepper label="Locuri în cameră" value={capacity} min={Math.max(1, room.people.length)} max={100} onChange={setCapacity} />
        </form>
        {room.people.length > 0 && (
          <div>
            <h3 className="mb-1.5 text-sm font-semibold">Cazați aici</h3>
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {room.people.map((p) => (
                <li key={p.id} className="flex items-center gap-2 py-1 pr-1.5 pl-4">
                  <span className="min-w-0 flex-1 break-words">{p.name}</span>
                  <button
                    type="button"
                    className="h-11 rounded-xl px-3 text-sm font-semibold text-soft hover:bg-page hover:text-ink"
                    aria-label={`Scoate din cameră: ${p.name}`}
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await api.updatePerson(p.id, { room_id: null });
                        await refresh();
                      })
                    }
                  >
                    Scoate
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <ErrorNote text={error} />
        <button form="room-form" className="btn btn-primary w-full" disabled={busy || !name.trim()}>
          Salvează
        </button>
        <DeleteButton
          label="Șterge camera"
          question={
            `Se șterge ${room.name}.` +
            (room.people.length ? ` ${count(room.people.length, 'persoană rămâne', 'persoane rămân')} în listă, fără cameră.` : '')
          }
          busy={busy}
          onConfirm={() =>
            run(async () => {
              await api.deleteRoom(room.id);
              await refresh();
              onClose();
            })
          }
        />
      </div>
    </Sheet>
  );
}

/** Tap people one after another; the sheet closes itself when the room is full. */
function FillRoom({ room, data, refresh, onClose }: FormProps & { room: RoomView; data: Data }) {
  const [query, setQuery] = useState('');
  const { busy, error, run } = useAction();
  const waiting = data.people.filter((p) => !p.room_id).sort(byName);
  const shown = waiting.filter((p) => fold(p.name).includes(fold(query)));
  return (
    <Sheet title={`${room.name}: ${room.free ? count(room.free, 'loc liber', 'locuri libere') : 'ocupată'}`} onClose={onClose}>
      <div className="space-y-3 pb-2">
        {room.people.length > 0 && (
          <p className="text-sm text-soft">În cameră: {room.people.map((p) => `${p.name} (${p.sex})`).join(', ')}</p>
        )}
        <ErrorNote text={error} />
        {waiting.length === 0 ? (
          <p className="py-4 text-soft">
            {data.people.length ? 'Toată lumea are deja cameră.' : 'Lista de persoane este goală. Adaugă persoane din secțiunea „Persoane”.'}
          </p>
        ) : (
          <>
            {waiting.length > 7 && (
              <input type="search" className="field" placeholder="Caută după nume" aria-label="Caută după nume" value={query} onChange={(e) => setQuery(e.target.value)} />
            )}
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
              {shown.map((p) => (
                <li key={p.id}>
                  <button
                    className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left hover:bg-page"
                    disabled={busy || !room.free}
                    onClick={() =>
                      run(async () => {
                        try {
                          await api.updatePerson(p.id, { room_id: room.id });
                        } finally {
                          await refresh();
                        }
                        if (room.free <= 1) onClose();
                      })
                    }
                  >
                    <SexBadge sex={p.sex} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words">{p.name}</span>
                      <span className="block text-sm text-soft">{describe(p)}</span>
                    </span>
                    <Plus size={20} className="text-brand" />
                  </button>
                </li>
              ))}
            </ul>
            {!shown.length && <p className="py-2 text-soft">Niciun nume găsit.</p>}
          </>
        )}
      </div>
    </Sheet>
  );
}
