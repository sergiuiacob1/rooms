import { ChevronRight, DoorOpen, Pencil, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import * as api from './api';
import { BuildingTabs, lastBuilding, RoomTile } from './BuildingTabs';
import { ageOf, byName, count, fold, isoDay, type BuildingView, type Data, type Person, type Sex } from './domain';
import { DeleteButton, Empty, ErrorNote, Field, Sheet, useAction } from './ui';

const SEX: Record<Sex, string> = { F: 'Feminin', M: 'Masculin', U: 'Sex necunoscut' };
export const ageText = (p: Person) => {
  const age = ageOf(p);
  return age === null ? '' : age === 0 ? 'sub 1 an' : count(age, 'an', 'ani');
};
export const describe = (p: Person) => [SEX[p.sex], ageText(p)].filter(Boolean).join(', ');

export const SexBadge = ({ sex }: { sex: Sex }) => (
  <span
    aria-hidden
    className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
      { F: 'bg-[#fbe3ea] text-[#9d2450]', M: 'bg-[#dfe9fb] text-[#1f4f9c]', U: 'bg-line text-soft' }[sex]
    }`}
  >
    {sex === 'U' ? '?' : sex}
  </span>
);

type Filter = 'all' | 'without' | 'with';

export function People(props: {
  tripId: string;
  data: Data;
  buildings: BuildingView[];
  refresh: () => Promise<void>;
}) {
  const { tripId, data, buildings, refresh } = props;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<Person | 'new' | null>(null);
  const [placing, setPlacing] = useState<Person | null>(null);

  const where = new Map(
    buildings.flatMap((b) => b.rooms.map((r) => [r.id, { building: b.name, room: r.name }] as const)),
  );
  const without = data.people.filter((p) => !p.room_id).length;
  const q = fold(query);
  const shown = data.people
    .filter((p) => filter === 'all' || (filter === 'with') === !!p.room_id)
    .filter((p) => fold(p.name).includes(q))
    .sort(byName);
  const chips: [Filter, string, number][] = [
    ['all', 'Toți', data.people.length],
    ['without', 'Fără cameră', without],
    ['with', 'Cu cameră', data.people.length - without],
  ];

  return (
    <section>
      {data.people.length === 0 ? (
        <Empty title="Nicio persoană încă" text="Adaugă persoanele pe care vrei să le cazezi.">
          <button className="btn btn-primary" onClick={() => setEditing('new')}>
            <Plus size={20} /> Adaugă persoană
          </button>
        </Empty>
      ) : (
        <>
          <div className="sticky top-(--header) z-[5] -mx-4 -mt-2 flex gap-2 bg-page px-4 py-2">
            <label className="relative min-w-0 flex-1">
              <Search size={20} className="pointer-events-none absolute top-3.5 left-3.5 text-soft" />
              <input
                type="search"
                className="field pl-11"
                placeholder="Caută după nume"
                aria-label="Caută după nume"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <button className="btn btn-primary px-4" onClick={() => setEditing('new')}>
              <Plus size={20} /> Adaugă
            </button>
          </div>
          <div className="mt-1 mb-3 flex flex-wrap gap-1.5">
            {chips.map(([id, label, n]) => (
              <button
                key={id}
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
                className={`h-10 rounded-full border px-2.5 text-sm font-semibold ${
                  filter === id ? 'border-brand bg-brand text-white' : 'border-line bg-white'
                }`}
              >
                {label} <span className="tabular-nums opacity-80">{n}</span>
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <Empty title="Niciun rezultat" text={q ? 'Verifică numele căutat sau filtrul ales.' : 'Nu este nimeni în această listă.'} />
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
              {shown.map((p) => {
                const place = p.room_id ? where.get(p.room_id) : undefined;
                return (
                  <li key={p.id}>
                    <button
                      className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-page"
                      onClick={() => setPlacing(p)}
                    >
                      <SexBadge sex={p.sex} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold break-words">{p.name}</span>
                        <span className="block text-sm text-soft">{describe(p)}</span>
                      </span>
                      {place ? (
                        <span className="max-w-[42%] text-right text-sm">
                          <span className="block truncate font-semibold">{place.room}</span>
                          <span className="block truncate text-soft">{place.building}</span>
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-warn-tint px-3 py-1.5 text-center text-sm font-semibold whitespace-nowrap text-warn">Alege camera</span>
                      )}
                      <ChevronRight size={18} className="shrink-0 text-soft" aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      {editing && (
        <PersonForm
          tripId={tripId}
          key={editing === 'new' ? 'new' : editing.id}
          person={editing === 'new' ? null : editing}
          buildings={buildings}
          refresh={refresh}
          onClose={() => setEditing(null)}
        />
      )}
      {placing && (
        <RoomPicker
          person={data.people.find((p) => p.id === placing.id) ?? placing}
          buildings={buildings}
          refresh={refresh}
          onEdit={() => {
            setEditing(placing);
            setPlacing(null);
          }}
          onClose={() => setPlacing(null)}
        />
      )}
    </section>
  );
}

function PersonForm(props: {
  tripId: string;
  person: Person | null;
  buildings: BuildingView[];
  refresh: () => Promise<void>;
  onClose: () => void;
}) {
  const { person } = props;
  const [name, setName] = useState(person?.name ?? '');
  const [sex, setSex] = useState<Sex | null>(person && person.sex !== 'U' ? person.sex : null);
  const [birthDate, setBirthDate] = useState(person?.birth_date ?? '');
  const [age, setAge] = useState(person?.age?.toString() ?? '');
  const [roomId, setRoomId] = useState(person?.room_id ?? '');
  const [added, setAdded] = useState('');
  const { busy, error, run, onSubmit } = useAction();

  async function save() {
    const next: api.PersonInput = {
      name: name.trim(),
      sex: sex!,
      birth_date: birthDate || null,
      age: birthDate || !age ? null : Number(age),
      room_id: roomId || null,
    };
    if (person) {
      // Send only what changed, so a colleague's edit to another field survives.
      const patch = Object.fromEntries(
        Object.entries(next).filter(([k, v]) => v !== person[k as keyof Person]),
      );
      if (Object.keys(patch).length) await api.updatePerson(person.id, patch);
    } else await api.addPerson(props.tripId, next);
    await props.refresh();
  }

  const saveAndNext = () =>
    run(async () => {
      await save();
      setAdded(name.trim());
      setName('');
      setSex(null);
      setBirthDate('');
      setAge('');
      setRoomId('');
      document.getElementById('person-name')?.focus();
    });

  const complete = !!name.trim() && !!sex;
  return (
    <Sheet title={person ? 'Modifică persoana' : 'Persoană nouă'} onClose={props.onClose}>
      <form
        className="space-y-4"
        onSubmit={onSubmit(async () => {
          await save();
          props.onClose();
        })}
      >
        {added && (
          <p role="status" className="rounded-xl bg-brand-tint px-3.5 py-2.5 text-sm font-medium text-brand-dark">
            {added}: persoană adăugată. O poți introduce pe următoarea.
          </p>
        )}
        <Field label="Nume">
          <input
            id="person-name"
            className="field"
            required
            maxLength={120}
            autoFocus={!person}
            autoComplete="off"
            autoCapitalize="words"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Sex</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['F', 'M'] as const).map((s) => (
              <label
                key={s}
                className={`flex h-12 cursor-pointer items-center justify-center rounded-xl border font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${
                  sex === s ? 'border-brand bg-brand-tint text-brand-dark' : 'border-line'
                }`}
              >
                <input type="radio" name="sex" required className="sr-only" checked={sex === s} onChange={() => setSex(s)} />
                {SEX[s]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-[3fr_2fr] gap-3">
          <Field label="Data nașterii" hint="opțional">
            <input
              type="date"
              className="field"
              min="1900-01-02"
              max={isoDay(new Date())}
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
            />
          </Field>
          <Field label="Vârstă" hint="opțional">
            <input
              className="field"
              inputMode="numeric"
              disabled={!!birthDate}
              value={birthDate ? (ageOf({ birth_date: birthDate, age: null }) ?? '') : age}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '').slice(0, 3);
                if (Number(v) <= 120) setAge(v);
              }}
            />
          </Field>
        </div>
{!person && (
        <Field label="Cameră" hint="opțional">
          <select className="field" value={roomId} onChange={(e) => setRoomId(e.target.value)}>
            <option value="">Fără cameră</option>
            {props.buildings.map((b) => (
              <optgroup key={b.id} label={b.name}>
                {b.rooms.map((r) => (
                  <option key={r.id} value={r.id} disabled={!r.free}>
                    {r.name} – {r.free ? count(r.free, 'loc liber', 'locuri libere') : 'ocupată'}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>
        )}
        <ErrorNote text={error} />
        <div className="grid gap-2">
          <button className="btn btn-primary" disabled={busy || !complete}>
            Salvează
          </button>
          {!person && (
            <button type="button" className="btn btn-plain" disabled={busy || !complete} onClick={saveAndNext}>
              Salvează și adaugă încă una
            </button>
          )}
          {person && (
            <DeleteButton
              label="Șterge persoana"
              question={`Ștergi definitiv din listă: ${person.name}?`}
              busy={busy}
              onConfirm={() =>
                run(async () => {
                  await api.deletePerson(person.id);
                  await props.refresh();
                  props.onClose();
                })
              }
            />
          )}
        </div>
      </form>
    </Sheet>
  );
}

function RoomPicker(props: {
  person: Person;
  buildings: BuildingView[];
  refresh: () => Promise<void>;
  onEdit: () => void;
  onClose: () => void;
}) {
  const { person } = props;
  const buildings = props.buildings.filter((b) => b.rooms.length);
  const [buildingId, setBuildingId] = useState(
    () => buildings.find((b) => b.rooms.some((r) => r.id === person.room_id))?.id ?? lastBuilding.id,
  );
  const { busy, error, run } = useAction();
  const building =
    buildings.find((b) => b.id === buildingId) ?? buildings.find((b) => b.taken < b.places) ?? buildings[0];
  const home = buildings
    .flatMap((b) => b.rooms.map((room) => ({ building: b, room })))
    .find((x) => x.room.id === person.room_id);
  const move = (room_id: string | null) =>
    run(async () => {
      try {
        await api.updatePerson(person.id, { room_id });
      } finally {
        await props.refresh();
      }
      if (room_id && building) lastBuilding.id = building.id;
      props.onClose();
    });
  return (
    <Sheet title={person.name} onClose={props.onClose}>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <SexBadge sex={person.sex} />
          <span className="min-w-0 flex-1 text-soft">{describe(person)}</span>
          <button className="btn btn-plain h-11 px-4" onClick={props.onEdit}>
            <Pencil size={18} /> Modifică
          </button>
        </div>
        <ErrorNote text={error} />
        {home && (
          <div className="flex items-center gap-3 rounded-2xl bg-brand-tint py-2 pr-2 pl-4">
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-brand-dark">Cazare actuală</span>
              <span className="block font-semibold break-words">
                {home.room.name}, {home.building.name}
              </span>
            </span>
            <button className="btn h-11 bg-white px-4 text-danger" disabled={busy} onClick={() => move(null)}>
              <DoorOpen size={18} /> Scoate
            </button>
          </div>
        )}
        {!building ? (
          <p className="pb-4 text-soft">Nu există camere. Adaugă întâi o clădire din secțiunea „Clădiri”.</p>
        ) : (
          <>
            <div className="-mx-5">
              <BuildingTabs buildings={buildings} selected={building} onSelect={setBuildingId} />
            </div>
            <ul aria-label={`Camere în ${building.name}`} className="grid grid-cols-2 gap-2">
              {building.rooms.map((r) => (
                <li key={r.id} className="min-w-0">
                  <RoomTile
                    room={r}
                    current={r.id === person.room_id}
                    disabled={busy || r.id === person.room_id || !r.free}
                    onClick={() => move(r.id)}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Sheet>
  );
}
