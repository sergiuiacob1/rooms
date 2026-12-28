/** 'U' = unknown: only on imported people, the form asks for F or M. */
export type Sex = 'F' | 'M' | 'U';
export type Trip = { id: string; name: string; created_at: string };
export type Building = { id: string; trip_id: string; name: string; created_at: string };
export type Room = { id: string; building_id: string; name: string; capacity: number };
export type Person = {
  id: string;
  trip_id: string;
  name: string;
  sex: Sex;
  birth_date: string | null;
  age: number | null;
  room_id: string | null;
};
export type Data = { buildings: Building[]; rooms: Room[]; people: Person[] };
export type AllData = Data & { trips: Trip[] };

const collator = new Intl.Collator('ro', { numeric: true, sensitivity: 'base' });
export const byName = (a: { name: string }, b: { name: string }) => collator.compare(a.name, b.name);

/** Romanian numerals: 1 persoană, 2 persoane, 20 de persoane, 101 persoane. */
export function count(n: number, one: string, many: string): string {
  if (n === 1) return `1 ${one}`;
  const rest = n % 100;
  return n !== 0 && (rest === 0 || rest >= 20) ? `${n} de ${many}` : `${n} ${many}`;
}

/** Birth dates are plain calendar days ("YYYY-MM-DD"), so no timezone is involved. */
export function ageOf(p: Pick<Person, 'birth_date' | 'age'>, today = new Date()): number | null {
  if (!p.birth_date) return p.age;
  const [y = 0, m = 0, d = 0] = p.birth_date.split('-').map(Number);
  const hadBirthday =
    today.getMonth() + 1 > m || (today.getMonth() + 1 === m && today.getDate() >= d);
  return today.getFullYear() - y - (hadBirthday ? 0 : 1);
}

export const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const formatDate = (iso: string) => iso.split('-').reverse().join('.');

/** Search ignores case and diacritics, so "stefan" finds "Ștefan". */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim();

export type RoomType = { capacity: number; n: number };
export type NewRoom = { name: string; capacity: number };

const TYPE_NAMES: Record<number, string> = { 1: 'Single', 2: 'Dublă', 3: 'Triplă', 4: 'Family' };
export const typeName = (capacity: number) => TYPE_NAMES[capacity] ?? 'Camera';

/** Rooms for the chosen types ("Dublă 1", "Triplă 1"…), continuing any existing numbering. */
export function newRooms(existing: string[], types: RoomType[]): NewRoom[] {
  const names = [...existing];
  for (const { capacity, n } of types) {
    const prefix = `${typeName(capacity)} `;
    const last = Math.max(
      0,
      ...names.filter((x) => x.startsWith(prefix)).map((x) => Number(x.slice(prefix.length)) || 0),
    );
    for (let i = 1; i <= n; i++) names.push(`${prefix}${last + i}`);
  }
  const capacities = types.flatMap(({ capacity, n }) => Array<number>(n).fill(capacity));
  return names.slice(existing.length).map((name, i) => ({ name, capacity: capacities[i]! }));
}

export type RoomView = Room & { people: Person[]; free: number };
export type BuildingView = Building & { rooms: RoomView[]; places: number; taken: number };

export function buildingViews(data: Data): BuildingView[] {
  // No Map.groupBy: iPhones before iOS 17.4 lack it.
  const inRoom = new Map<string | null, Person[]>();
  for (const p of data.people) inRoom.set(p.room_id, [...(inRoom.get(p.room_id) ?? []), p]);
  return data.buildings
    .map((b) => {
      const rooms = data.rooms
        .filter((r) => r.building_id === b.id)
        .map((r) => {
          const people = (inRoom.get(r.id) ?? []).toSorted(byName);
          return { ...r, people, free: Math.max(0, r.capacity - people.length) };
        })
        .sort(byName);
      return {
        ...b,
        rooms,
        places: rooms.reduce((s, r) => s + r.capacity, 0),
        taken: rooms.reduce((s, r) => s + r.people.length, 0),
      };
    })
    .sort(byName);
}
