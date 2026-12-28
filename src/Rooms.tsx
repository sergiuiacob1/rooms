import { Pencil, Plus, X } from 'lucide-react';
import { useState } from 'react';
import * as api from './api';
import { BuildingTabs, lastBuilding, RoomTile } from './BuildingTabs';
import { byName, count, fold, newRooms, typeName, type BuildingView, type Data, type RoomType, type RoomView } from './domain';
import { ageText, describe, SexBadge } from './People';
import { DeleteButton, Empty, ErrorNote, Field, Sheet, Stepper, useAction } from './ui';

type Open = 'new' | 'edit' | 'add' | { room: string };

/** A tab per building; the selected one is in the URL as #rooms/<id>. */
export function Buildings(props: {
  tripId: string;
  buildingId: string | undefined;
  buildings: BuildingView[];
  data: Data;
  refresh: () => Promise<void>;
}) {
  const { buildings, data, refresh } = props;
  const [open, setOpen] = useState<Open | null>(null);
  const [onlyFree, setOnlyFree] = useState(false);
  const onClose = () => setOpen(null);
  const wanted = props.buildingId || lastBuilding.id;
  const building = buildings.find((b) => b.id === wanted) ?? buildings[0];
  const select = (id: string) => {
    lastBuilding.id = id;
    location.replace(`#rooms/${id}`); // no history entry: "back" should not replay every tab
  };
  const free = building?.rooms.filter((r) => r.free) ?? [];
  const room = open && typeof open === 'object' ? building?.rooms.find((r) => r.id === open.room) : undefined;

  return (
    <section>
      {!building ? (
        <Empty title="Nicio clădire încă" text="Adaugă o clădire și tipurile de camere pe care le are.">
          <button className="btn btn-primary" onClick={() => setOpen('new')}>
            <Plus size={20} /> Adaugă clădire
          </button>
        </Empty>
      ) : (
        <>
          <div className="sticky top-(--header) z-[5] -mx-4 -mt-4 border-b border-line bg-page">
            <BuildingTabs buildings={buildings} selected={building} onSelect={select}>
              <button
                className="flex h-13 shrink-0 items-center gap-1.5 rounded-xl border border-dashed border-soft/50 px-3.5 font-semibold text-soft"
                onClick={() => setOpen('new')}
              >
                <Plus size={18} /> Clădire
              </button>
            </BuildingTabs>
          </div>
          <div className="my-3 flex items-center gap-2">
            {([[false, 'Toate', building.rooms.length], [true, 'Cu locuri', free.length]] as const).map(([value, label, n]) => (
              <button
                key={label}
                aria-pressed={onlyFree === value}
                onClick={() => setOnlyFree(value)}
                className={`h-10 rounded-full border px-3.5 text-sm font-semibold ${onlyFree === value ? 'border-brand bg-brand text-white' : 'border-line bg-white'}`}
              >
                {label} <span className="tabular-nums opacity-80">{n}</span>
              </button>
            ))}
            <button className="ml-auto flex h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-brand" aria-label={`Modifică clădirea ${building.name}`} onClick={() => setOpen('edit')}>
              <Pencil size={18} /> Clădire
            </button>
          </div>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {(onlyFree ? free : building.rooms).map((r) => (
              <li key={r.id} className="min-w-0">
                <RoomTile room={r} onClick={() => setOpen({ room: r.id })} />
              </li>
            ))}
            <li>
              <button
                className="flex h-full min-h-19 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-soft/50 px-2 text-sm font-semibold text-soft"
                onClick={() => setOpen('add')}
              >
                <Plus size={18} /> Adaugă camere
              </button>
            </li>
          </ul>
        </>
      )}
      {open === 'new' && <NewBuilding tripId={props.tripId} refresh={refresh} onAdded={select} onClose={onClose} />}
      {open === 'edit' && building && <EditBuilding building={building} refresh={refresh} onClose={onClose} />}
      {open === 'add' && building && <AddRooms building={building} refresh={refresh} onClose={onClose} />}
      {room && <RoomSheet room={room} data={data} refresh={refresh} onClose={onClose} />}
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

function NewBuilding({ tripId, refresh, onAdded, onClose }: FormProps & { tripId: string; onAdded: (id: string) => void }) {
  const [name, setName] = useState('');
  const [types, setTypes] = useState<RoomType[]>([{ capacity: 2, n: 5 }]);
  const { busy, error, onSubmit } = useAction();
  return (
    <Sheet title="Clădire nouă" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={onSubmit(async () => {
          const id = await api.addBuilding(tripId, name.trim(), newRooms([], types));
          await refresh();
          onAdded(id);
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

/** Who is in the room, and the people who can still be added, one tap each. */
function RoomSheet({ room, data, refresh, onClose }: FormProps & { room: RoomView; data: Data }) {
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState('');
  const { busy, error, run } = useAction();
  if (editing) return <EditRoom room={room} refresh={refresh} onClose={onClose} />;

  const waiting = data.people.filter((p) => !p.room_id).sort(byName);
  const shown = waiting.filter((p) => fold(p.name).includes(fold(query)));
  const place = (person: string, room_id: string | null) =>
    run(async () => {
      try {
        await api.updatePerson(person, { room_id });
      } finally {
        await refresh();
      }
      setQuery('');
    });
  return (
    <Sheet title={room.name} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="font-semibold">
            {room.people.length} din {count(room.capacity, 'loc ocupat', 'locuri ocupate')}
          </p>
          <button className="btn btn-plain h-11 px-4" onClick={() => setEditing(true)}>
            <Pencil size={18} /> Modifică
          </button>
        </div>
        <ErrorNote text={error} />
        {room.people.length > 0 && (
          <ul aria-label="În cameră" className="divide-y divide-line rounded-2xl border border-line">
            {room.people.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2 pr-1.5 pl-3.5">
                <SexBadge sex={p.sex} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold break-words">{p.name}</span>
                  <span className="block text-sm text-soft">{ageText(p)}</span>
                </span>
                <button
                  className="h-11 rounded-xl px-3 text-sm font-semibold text-soft hover:bg-page hover:text-ink"
                  aria-label={`Scoate din cameră: ${p.name}`}
                  disabled={busy}
                  onClick={() => place(p.id, null)}
                >
                  Scoate
                </button>
              </li>
            ))}
          </ul>
        )}
        {room.free > 0 && (
          <div>
            <h3 className="mb-2 font-bold">Adaugă în cameră</h3>
            {waiting.length === 0 ? (
              <p className="pb-3 text-soft">
                {data.people.length ? 'Toată lumea are deja cameră.' : 'Lista de persoane este goală. Adaugă persoane din secțiunea „Persoane”.'}
              </p>
            ) : (
              <>
                {(waiting.length > 7 || query) && (
                  <input type="search" className="field mb-2" placeholder="Caută după nume" aria-label="Caută după nume" value={query} onChange={(e) => setQuery(e.target.value)} />
                )}
                <ul aria-label="Fără cameră" className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
                  {shown.map((p) => (
                    <li key={p.id}>
                      <button className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left hover:bg-page" disabled={busy} onClick={() => place(p.id, room.id)}>
                        <SexBadge sex={p.sex} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold break-words">{p.name}</span>
                          <span className="block text-sm text-soft">{describe(p)}</span>
                        </span>
                        <Plus size={20} className="text-brand" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
                {!shown.length && <p className="py-2 text-soft">Niciun nume găsit.</p>}
              </>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}
