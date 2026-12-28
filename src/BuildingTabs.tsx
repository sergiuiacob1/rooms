import { useEffect, useRef, type ReactNode } from 'react';
import { count, type BuildingView, type RoomView } from './domain';

/** People usually work through one building at a time, so every screen reopens on it. */
export const lastBuilding = { id: '' };

/** One swipeable row of buildings, whatever their number, with places taken in each. */
export function BuildingTabs(props: {
  buildings: BuildingView[];
  selected: BuildingView | undefined;
  onSelect: (id: string) => void;
  children?: ReactNode;
}) {
  const active = useRef<HTMLButtonElement>(null);
  const id = props.selected?.id;
  useEffect(() => {
    active.current?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [id]);
  return (
    <div role="group" aria-label="Clădiri" className="flex snap-x gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none]">
      {props.buildings.map((b) => (
        <button
          key={b.id}
          ref={b.id === id ? active : undefined}
          aria-pressed={b.id === id}
          onClick={() => props.onSelect(b.id)}
          className={`h-13 max-w-52 shrink-0 snap-center rounded-xl border px-3.5 text-left leading-tight ${
            b.id === id ? 'border-brand bg-brand text-white' : 'border-line bg-white'
          }`}
        >
          <span className="block truncate font-semibold">{b.name}</span>
          <span className={`block text-sm ${b.id === id ? 'text-white/85' : 'text-soft'}`}>
            {b.places > b.taken ? count(b.places - b.taken, 'loc liber', 'locuri libere') : 'Complet'}
          </span>
        </button>
      ))}
      {props.children}
    </div>
  );
}

/** Compact room card: two fit side by side on a phone. */
export function RoomTile(props: { room: RoomView; current?: boolean; disabled?: boolean; onClick: () => void }) {
  const { room, current } = props;
  return (
    <button
      disabled={props.disabled}
      onClick={props.onClick}
      className={`flex h-full min-h-19 w-full min-w-0 flex-col rounded-xl border p-3 text-left enabled:hover:border-brand ${
        room.free ? 'border-line bg-white' : 'border-transparent bg-brand-tint'
      } ${current ? 'border-brand' : ''}`}
    >
      <span className="flex w-full items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate font-bold">{room.name}</span>
        <span className="shrink-0 text-sm font-semibold text-brand-dark tabular-nums">
          {room.people.length}/{room.capacity}
        </span>
      </span>
      {room.people.map((p) => (
        <span key={p.id} className="block w-full truncate text-sm">
          {p.name}
        </span>
      ))}
      {(current || !room.people.length || (props.disabled && !room.free)) && (
        <span className="mt-0.5 text-sm text-soft">
          {current ? 'Camera actuală' : room.people.length ? 'Ocupată' : 'Liberă'}
        </span>
      )}
    </button>
  );
}
