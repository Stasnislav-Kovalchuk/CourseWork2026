import { useMemo } from 'react';
import { api } from '../api/client';
import type { Slot, WorkingHours } from '../api/types';
import { WEEKDAYS_SHORT, addDays, formatTime, nowLocal, parseLocal, today } from '../utils/format';
import { DataState, useAsync } from './ui';

interface Props {
  doctorId: number;
  workingHours: WorkingHours[];
  date: string;
  onDateChange(date: string): void;
  selected: string | null;
  onSelect(startsAt: string): void;
  days?: number;
}

/** Вибір дати (наступні N днів) і вільного слоту лікаря. */
export function SlotPicker({ doctorId, workingHours, date, onDateChange, selected, onSelect, days = 14 }: Props) {
  const dates = useMemo(() => Array.from({ length: days }, (_, i) => addDays(today(), i)), [days]);
  const works = (d: string) => workingHours.some((h) => h.weekday === parseLocal(d).getDay());
  const slots = useAsync(() => api.get<Slot[]>(`/doctors/${doctorId}/slots`, { date }), [doctorId, date]);
  const free = slots.data?.filter((s) => s.available).length ?? 0;

  return (
    <div className="slot-picker">
      <div className="date-strip">
        {dates.map((d) => {
          const dt = parseLocal(d);
          const off = !works(d);
          return (
            <button
              key={d}
              type="button"
              className={`date-chip ${d === date ? 'selected' : ''}`}
              disabled={off}
              onClick={() => onDateChange(d)}
              title={off ? 'Лікар не працює' : undefined}
            >
              <span className="date-chip-wd">{WEEKDAYS_SHORT[dt.getDay()]}</span>
              <span className="date-chip-day">{dt.getDate()}</span>
              <span className="date-chip-month">{dt.toLocaleDateString('uk-UA', { month: 'short' })}</span>
            </button>
          );
        })}
      </div>
      <DataState
        loading={slots.loading}
        error={slots.error}
        empty={(slots.data?.length ?? 0) === 0}
        emptyText="У цей день лікар не приймає. Оберіть іншу дату."
      >
        <p className="muted small">
          Вільних слотів: <strong>{free}</strong> з {slots.data?.length}
        </p>
        <div className="slots">
          {slots.data?.map((s) => (
            <button
              key={s.startsAt}
              type="button"
              disabled={!s.available}
              className={`slot ${selected === s.startsAt ? 'selected' : ''}`}
              onClick={() => onSelect(s.startsAt)}
            >
              {formatTime(s.startsAt)}
            </button>
          ))}
        </div>
      </DataState>
    </div>
  );
}

/**
 * Перша робоча дата лікаря, починаючи з сьогодні.
 * Сьогоднішній день пропускаємо, якщо прийом лікаря вже закінчився, щоб пацієнт не бачив лише зайняті слоти.
 */
export function firstWorkingDate(hours: WorkingHours[]): string {
  const timeNow = nowLocal().slice(11);
  for (let i = 0; i < 14; i++) {
    const d = addDays(today(), i);
    const h = hours.find((x) => x.weekday === parseLocal(d).getDay());
    if (h && (i > 0 || h.endTime > timeNow)) return d;
  }
  return today();
}
