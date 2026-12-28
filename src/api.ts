import { createClient } from '@supabase/supabase-js';
import type { Building, Data, Person, Room } from './domain';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase = createClient(url, key);

/** Supabase Auth wants an e-mail; people type a plain username. */
const toEmail = (user: string) => {
  const u = user.trim().toLowerCase();
  return u.includes('@') ? u : `${u}@rooms.local`;
};

const MESSAGES: Record<string, string> = {
  ROOM_FULL: 'Camera s-a ocupat între timp. Alege altă cameră.',
  CAPACITY_TOO_SMALL: 'În cameră sunt deja mai multe persoane decât locurile alese.',
  '23503': 'Camera sau clădirea a fost ștearsă între timp.',
  '23505': 'Există deja o cameră cu acest nume în clădire.',
  '23514': 'Datele introduse nu sunt valide.',
  '42501': 'Contul nu are acces la aceste date.',
  invalid_credentials: 'Utilizator sau parolă greșită.',
  over_request_rate_limit: 'Prea multe încercări. Așteaptă puțin și încearcă din nou.',
};

export function errorText(e: unknown): string {
  const { message = '', code = '' } = (e ?? {}) as { message?: string; code?: string };
  return (
    MESSAGES[message] ??
    MESSAGES[code] ??
    (/fetch|network|load failed/i.test(message)
      ? 'Nu există conexiune. Verifică internetul și încearcă din nou.'
      : 'Ceva nu a mers. Încearcă din nou.')
  );
}

export async function signIn(user: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: toEmail(user), password });
  if (error) throw error;
}
/** Only this device: the account is shared, the others must stay signed in. */
export const signOut = () => supabase.auth.signOut({ scope: 'local' });

/** The API returns at most 1000 rows per request, so read page by page. */
async function all<T>(table: string): Promise<T[]> {
  const size = 1000;
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order('id')
      .range(rows.length, rows.length + size - 1);
    if (error) throw error;
    rows.push(...(data as T[]));
    if (data.length < size) return rows;
  }
}

export async function load(): Promise<Data> {
  const [buildings, rooms, people] = await Promise.all([
    all<Building>('buildings'),
    all<Room>('rooms'),
    all<Person>('people'),
  ]);
  return { buildings, rooms, people };
}

export type PersonInput = Omit<Person, 'id'>;
type Table = 'buildings' | 'rooms' | 'people';

async function insert(table: Table, rows: object | object[]) {
  const { error } = await supabase.from(table).insert(rows);
  if (error) throw error;
}
async function update(table: Table, id: string, patch: object) {
  const { data, error } = await supabase.from(table).update(patch).eq('id', id).select('id');
  if (error) throw error;
  if (!data.length) throw { code: 'GONE' };
}
async function remove(table: Table, id: string) {
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) throw error;
}
MESSAGES.GONE = 'Elementul a fost șters între timp de altcineva.';

export const addPerson = (p: PersonInput) => insert('people', p);
export const updatePerson = (id: string, p: Partial<PersonInput>) => update('people', id, p);
export const deletePerson = (id: string) => remove('people', id);

export async function addBuilding(name: string, rooms: number, capacity: number) {
  const { error } = await supabase.rpc('create_building', {
    p_name: name,
    p_rooms: rooms,
    p_capacity: capacity,
  });
  if (error) throw error;
}
export const renameBuilding = (id: string, name: string) => update('buildings', id, { name });
export const deleteBuilding = (id: string) => remove('buildings', id);

export const addRooms = (building_id: string, names: string[], capacity: number) =>
  insert('rooms', names.map((name) => ({ building_id, name, capacity })));
export const updateRoom = (id: string, r: Partial<Pick<Room, 'name' | 'capacity'>>) =>
  update('rooms', id, r);
export const deleteRoom = (id: string) => remove('rooms', id);

/** Calls back on any change made by anyone, and whenever the live feed (re)starts. */
export function onChange(cb: () => void): () => void {
  const channel = supabase.channel(`changes-${crypto.randomUUID()}`);
  for (const table of ['buildings', 'rooms', 'people'])
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, cb);
  // "SUBSCRIBED" comes up to 2s before the database feed is ready; this event marks
  // the real start, so re-read then to pick up anything changed in between.
  channel.on('system', {}, cb);
  channel.subscribe();
  return () => void supabase.removeChannel(channel);
}
