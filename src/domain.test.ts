import { expect, test } from 'vitest';
import { ageOf, buildingViews, byName, count, fold, formatDate, newRooms } from './domain';

test('Romanian numerals', () => {
  const p = (n: number) => count(n, 'persoană', 'persoane');
  expect([0, 1, 2, 19, 20, 100, 101, 119, 120].map(p)).toEqual([
    '0 persoane', '1 persoană', '2 persoane', '19 persoane', '20 de persoane',
    '100 de persoane', '101 persoane', '119 persoane', '120 de persoane',
  ]);
});

test('age is computed from the birth date', () => {
  const p = { birth_date: '2000-06-15', age: null };
  expect(ageOf(p, new Date(2026, 5, 14))).toBe(25);
  expect(ageOf(p, new Date(2026, 5, 15))).toBe(26);
  expect(ageOf({ birth_date: null, age: 40 })).toBe(40);
  expect(ageOf({ birth_date: null, age: null })).toBeNull();
});

test('formatting, search and sorting', () => {
  expect(formatDate('2000-06-05')).toBe('05.06.2000');
  expect(fold(' Ștefan Țăranu ')).toBe('stefan taranu');
  const names = ['Camera 10', 'Camera 2', 'Camera 1'].map((name) => ({ name }));
  expect(names.sort(byName).map((n) => n.name)).toEqual(['Camera 1', 'Camera 2', 'Camera 10']);
});

test('new rooms mix types and continue the numbering', () => {
  const rooms = newRooms(['Dublă 3', 'Mansardă'], [
    { capacity: 2, n: 2 },
    { capacity: 3, n: 1 },
    { capacity: 2, n: 1 },
    { capacity: 6, n: 1 },
  ]);
  expect(rooms.map((r) => `${r.name}/${r.capacity}`)).toEqual([
    'Dublă 4/2', 'Dublă 5/2', 'Triplă 1/3', 'Dublă 6/2', 'Camera 1/6',
  ]);
});

test('free places per room and building', () => {
  const [b] = buildingViews({
    buildings: [{ id: 'b', trip_id: 't', name: 'Vila', created_at: '' }],
    rooms: [{ id: 'r', building_id: 'b', name: 'Camera 1', capacity: 3 }],
    people: [{ id: 'p', trip_id: 't', name: 'Ana', sex: 'F', birth_date: null, age: null, room_id: 'r' }],
  });
  expect(b?.rooms[0]?.free).toBe(2);
  expect([b?.places, b?.taken]).toEqual([3, 1]);
});
