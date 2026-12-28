import { ChevronRight, DoorOpen, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import * as api from './api';
import { ageOf, byName, count, fold, isoDay, type BuildingView, type Data, type Person, type Sex } from './domain';
import { DeleteButton, Empty, ErrorNote, Field, Sheet, useAction } from './ui';

const SEX: Record<Sex, string> = { F: 'Feminin', M: 'Masculin' };
export const ageText = (p: Person) => {
  const age = ageOf(p);
  return age === null ? '' : age === 0 ? 'sub 1 an' : count(age, 'an', 'ani');
};
export const describe = (p: Person) => [SEX[p.sex], ageText(p)].filter(Boolean).join(', ');

export const SexBadge = ({ sex }: { sex: Sex }) => (
  <span
    aria-hidden
    className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
      sex === 'F' ? 'bg-[#fbe3ea] text-[#9d2450]' : 'bg-[#dfe9fb] text-[#1f4f9c]'
    }`}
  >
    {sex}
  </span>
);

type Filter = 'all' | 'without' | 'with';

export function People(props: {
  data: Data;
  buildings: BuildingView[];
  refresh: () => Promise<void>;
}) {
  const { data, buildings, refresh } = props;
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
          <div className="flex gap-2">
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
          <div className="my-3 flex flex-wrap gap-2">
            {chips.map(([id, label, n]) => (
              <button
                key={id}
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
                className={`h-10 rounded-full border px-3.5 text-sm font-semibold ${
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
                  <li key={p.id} className="flex items-stretch">
                    <button
                      className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-3.5 text-left hover:bg-page"
                      onClick={() => setEditing(p)}
                    >
                      <SexBadge sex={p.sex} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold break-words">{p.name}</span>
                        <span className="block text-sm text-soft">{describe(p)}</span>
                      </span>
                    </button>
                    <button
                      aria-label={place ? `Schimbă camera pentru ${p.name}: ${place.building}, ${place.room}` : `Alege camera pentru ${p.name}`}
                      onClick={() => setPlacing(p)}
                      className="flex w-[42%] max-w-56 shrink-0 items-center justify-end gap-1 px-3 text-right text-sm hover:bg-page"
                    >
                      {place ? (
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{place.room}</span>
                          <span className="block truncate text-soft">{place.building}</span>
                        </span>
                      ) : (
                        <span className="rounded-full bg-warn-tint px-3 py-1.5 font-semibold text-warn">Alege camera</span>
                      )}
                      <ChevronRight size={18} className="shrink-0 text-soft" />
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
          onClose={() => setPlacing(null)}
        />
      )}
    </section>
  );
}

function PersonForm(props: {
  person: Person | null;
  buildings: BuildingView[];
  refresh: () => Promise<void>;
  onClose: () => void;
}) {
  const { person } = props;
  const [name, setName] = useState(person?.name ?? '');
  const [sex, setSex] = useState<Sex | null>(person?.sex ?? null);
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
    } else await api.addPerson(next);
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
        <Field label="Cameră" hint="opțional">
          <select className="field" value={roomId} onChange={(e) => setRoomId(e.target.value)}>
            <option value="">Fără cameră</option>
            {props.buildings.map((b) => (
              <optgroup key={b.id} label={b.name}>
                {b.rooms.map((r) => (
                  <option key={r.id} value={r.id} disabled={!r.free && r.id !== person?.room_id}>
                    {r.name} – {r.free ? count(r.free, 'loc liber', 'locuri libere') : 'ocupată'}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>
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
  onClose: () => void;
}) {
  const { person, buildings } = props;
  const { busy, error, run } = useAction();
  const move = (room_id: string | null) =>
    run(async () => {
      try {
        await api.updatePerson(person.id, { room_id });
      } finally {
        await props.refresh();
      }
      props.onClose();
    });
  const hasRooms = buildings.some((b) => b.rooms.length);
  return (
    <Sheet title={person.name} onClose={props.onClose}>
      <div className="space-y-4">
        <ErrorNote text={error} />
        {!hasRooms && <p className="pb-4 text-soft">Nu există camere. Adaugă întâi o clădire din secțiunea „Camere”.</p>}
        {person.room_id && (
          <button className="btn btn-plain w-full" disabled={busy} onClick={() => move(null)}>
            <DoorOpen size={20} /> Scoate din cameră
          </button>
        )}
        {buildings
          .filter((b) => b.rooms.length)
          .map((b) => (
            <div key={b.id}>
              <h3 className="mb-1.5 font-bold">{b.name}</h3>
              <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
                {b.rooms.map((r) => {
                  const current = r.id === person.room_id;
                  return (
                    <li key={r.id}>
                      <button
                        className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left enabled:hover:bg-page disabled:text-soft"
                        disabled={busy || current || !r.free}
                        onClick={() => move(r.id)}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{r.name}</span>
                          {r.people.length > 0 && (
                            <span className="block text-sm text-soft">
                              {r.people.map((p) => `${p.name} (${p.sex})`).join(', ')}
                            </span>
                          )}
                        </span>
                        <span className={`shrink-0 text-sm font-semibold ${r.free && !current ? 'text-brand' : ''}`}>
                          {current ? 'Camera actuală' : r.free ? count(r.free, 'loc liber', 'locuri libere') : 'Ocupată'}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
      </div>
    </Sheet>
  );
}
