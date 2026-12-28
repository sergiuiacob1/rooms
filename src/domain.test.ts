import { expect, test } from 'vitest';
import { ageOf, buildingViews, byName, count, fold, formatDate, nextRoomNames } from './domain';

test('numerale în română', () => {
  const p = (n: number) => count(n, 'persoană', 'persoane');
  expect([0, 1, 2, 19, 20, 100, 101, 119, 120].map(p)).toEqual([
    '0 persoane', '1 persoană', '2 persoane', '19 persoane', '20 de persoane',
    '100 de persoane', '101 persoane', '119 persoane', '120 de persoane',
  ]);
});

test('vârsta se calculează din data nașterii', () => {
  const p = { birth_date: '2000-06-15', age: null };
  expect(ageOf(p, new Date(2026, 5, 14))).toBe(25);
  expect(ageOf(p, new Date(2026, 5, 15))).toBe(26);
  expect(ageOf({ birth_date: null, age: 40 })).toBe(40);
  expect(ageOf({ birth_date: null, age: null })).toBeNull();
});

test('format, căutare și sortare', () => {
  expect(formatDate('2000-06-05')).toBe('05.06.2000');
  expect(fold(' Ștefan Țăranu ')).toBe('stefan taranu');
  const names = ['Camera 10', 'Camera 2', 'Camera 1'].map((name) => ({ name }));
  expect(names.sort(byName).map((n) => n.name)).toEqual(['Camera 1', 'Camera 2', 'Camera 10']);
});

test('camerele noi continuă numerotarea', () => {
  expect(nextRoomNames([], 2)).toEqual(['Camera 1', 'Camera 2']);
  expect(nextRoomNames(['Camera 3', 'Mansardă'], 2)).toEqual(['Camera 4', 'Camera 5']);
});

test('locuri libere pe cameră și clădire', () => {
  const [b] = buildingViews({
    buildings: [{ id: 'b', name: 'Vila', created_at: '' }],
    rooms: [{ id: 'r', building_id: 'b', name: 'Camera 1', capacity: 3 }],
    people: [{ id: 'p', name: 'Ana', sex: 'F', birth_date: null, age: null, room_id: 'r' }],
  });
  expect(b?.rooms[0]?.free).toBe(2);
  expect([b?.places, b?.taken]).toEqual([3, 1]);
});
