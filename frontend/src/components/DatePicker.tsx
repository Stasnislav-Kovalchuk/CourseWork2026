import { useEffect, useMemo, useRef, useState } from 'react';

/**
 * Власний календар замість системного <input type="date">:
 * однаковий вигляд у всіх браузерах, українська локаль, тиждень з понеділка,
 * швидкий перехід між місяцями та роками (зручно для дати народження),
 * обмеження min/max. Значення — рядок 'YYYY-MM-DD' (або '').
 */

const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
const MONTHS_GEN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

type View = 'days' | 'months' | 'years';

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const todayIso = () => {
  const t = new Date();
  return iso(t.getFullYear(), t.getMonth(), t.getDate());
};
const parse = (value: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
};
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

/** Сьогоднішня дата у форматі YYYY-MM-DD (за місцевим часом). */
export const todayDate = todayIso;

export function formatDateUk(value: string): string {
  const p = parse(value);
  return p ? `${p.d} ${MONTHS_GEN[p.m]} ${p.y}` : '';
}

interface Props {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Ім'я для FormData: компонент додає приховане поле з цим іменем. */
  name?: string;
  min?: string;
  max?: string;
  required?: boolean;
  placeholder?: string;
  /** Початковий вид, коли дату ще не вибрано (для дати народження зручніше почати з років). */
  startView?: View;
  /** Рік, з якого починати, якщо значення порожнє. */
  initialYear?: number;
  clearable?: boolean;
  showToday?: boolean;
}

export function DatePicker({
  value,
  defaultValue = '',
  onChange,
  name,
  min,
  max,
  required,
  placeholder = 'Оберіть дату',
  startView = 'days',
  initialYear,
  clearable = false,
  showToday = true,
}: Props) {
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const selected = parse(current);
  const today = todayIso();

  const anchor = () => {
    if (selected) return { y: selected.y, m: selected.m };
    const fallback = parse(max && max < today ? max : today)!;
    return { y: initialYear ?? fallback.y, m: initialYear ? 0 : fallback.m };
  };

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>('days');
  const [cursor, setCursor] = useState(anchor);
  const rootRef = useRef<HTMLDivElement>(null);
  // Календар позиціонується відносно вікна (position: fixed), щоб його не обрізали модальні вікна з прокруткою
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const POP_W = 312;
  const POP_H = 390;
  const place = () => {
    const r = rootRef.current?.querySelector('.datepicker-trigger')?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom;
    const top = below >= POP_H + 8 || r.top < POP_H + 8 ? r.bottom + 8 : r.top - POP_H - 8;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - POP_W - 8));
    setPos({ top, left });
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    const reposition = () => place();
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open) {
      setCursor(anchor());
      setView(selected ? 'days' : startView);
      place();
    }
    setOpen(!open);
  };

  const commit = (v: string) => {
    if (value === undefined) setInner(v);
    onChange?.(v);
  };

  const outOfRange = (v: string) => (min !== undefined && v < min) || (max !== undefined && v > max);
  const minY = parse(min ?? '')?.y ?? 1900;
  const maxY = parse(max ?? '')?.y ?? new Date().getFullYear() + 10;

  const shiftMonth = (delta: number) =>
    setCursor(({ y, m }) => {
      const t = y * 12 + m + delta;
      return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
    });

  const cells = useMemo(() => {
    const first = (new Date(cursor.y, cursor.m, 1).getDay() + 6) % 7; // понеділок = 0
    const total = daysIn(cursor.y, cursor.m);
    const prevTotal = daysIn(cursor.y, cursor.m - 1);
    const list: { v: string; d: number; other: boolean }[] = [];
    for (let i = first - 1; i >= 0; i--) {
      const pm = cursor.m === 0 ? 11 : cursor.m - 1;
      const py = cursor.m === 0 ? cursor.y - 1 : cursor.y;
      list.push({ v: iso(py, pm, prevTotal - i), d: prevTotal - i, other: true });
    }
    for (let d = 1; d <= total; d++) list.push({ v: iso(cursor.y, cursor.m, d), d, other: false });
    let nd = 1;
    while (list.length % 7 !== 0 || list.length < 42) {
      const nm = cursor.m === 11 ? 0 : cursor.m + 1;
      const ny = cursor.m === 11 ? cursor.y + 1 : cursor.y;
      list.push({ v: iso(ny, nm, nd), d: nd++, other: true });
    }
    return list;
  }, [cursor]);

  const yearPageStart = cursor.y - (((cursor.y - 1900) % 20) + 20) % 20;
  const years = Array.from({ length: 20 }, (_, i) => yearPageStart + i);

  return (
    <div className={`datepicker${open ? ' open' : ''}`} ref={rootRef}>
      <button type="button" className={`datepicker-trigger${current ? '' : ' empty'}`} onClick={toggle} aria-haspopup="dialog" aria-expanded={open}>
        <span>{current ? formatDateUk(current) : placeholder}</span>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15.5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M3.5 9.5h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
      {/* Поле для FormData і вбудованої перевірки required */}
      <input
        className="datepicker-native"
        tabIndex={-1}
        aria-hidden="true"
        name={name}
        value={current}
        required={required}
        onChange={() => undefined}
        onFocus={() => !open && toggle()}
      />

      {open && (
        <div className="datepicker-pop" role="dialog" aria-label="Вибір дати" style={pos ?? undefined} onClick={(e) => e.preventDefault()}>
          <div className="dp-head">
            <button type="button" className="dp-nav" aria-label="Назад"
              onClick={() => (view === 'days' ? shiftMonth(-1) : view === 'months' ? setCursor((c) => ({ ...c, y: c.y - 1 })) : setCursor((c) => ({ ...c, y: c.y - 20 })))}>
              ‹
            </button>
            <div className="dp-title">
              {view === 'days' && (
                <>
                  <button type="button" onClick={() => setView('months')}>{MONTHS[cursor.m]}</button>
                  <button type="button" onClick={() => setView('years')}>{cursor.y}</button>
                </>
              )}
              {view === 'months' && <button type="button" onClick={() => setView('years')}>{cursor.y}</button>}
              {view === 'years' && <span>{years[0]} – {years[years.length - 1]}</span>}
            </div>
            <button type="button" className="dp-nav" aria-label="Вперед"
              onClick={() => (view === 'days' ? shiftMonth(1) : view === 'months' ? setCursor((c) => ({ ...c, y: c.y + 1 })) : setCursor((c) => ({ ...c, y: c.y + 20 })))}>
              ›
            </button>
          </div>

          {view === 'days' && (
            <div className="dp-grid dp-days">
              {WEEKDAYS.map((w, i) => (
                <span key={w} className={`dp-wd${i > 4 ? ' weekend' : ''}`}>{w}</span>
              ))}
              {cells.map((c) => {
                const disabled = outOfRange(c.v);
                const cls = ['dp-day', c.other && 'other', c.v === today && 'today', c.v === current && 'selected'].filter(Boolean).join(' ');
                return (
                  <button key={c.v} type="button" className={cls} disabled={disabled}
                    onClick={() => { commit(c.v); setOpen(false); }}>
                    {c.d}
                  </button>
                );
              })}
            </div>
          )}

          {view === 'months' && (
            <div className="dp-grid dp-months">
              {MONTHS.map((label, m) => {
                const disabled = (min && iso(cursor.y, m, daysIn(cursor.y, m)) < min) || (max && iso(cursor.y, m, 1) > max);
                const cls = ['dp-cell', selected && selected.y === cursor.y && selected.m === m && 'selected'].filter(Boolean).join(' ');
                return (
                  <button key={label} type="button" className={cls} disabled={!!disabled}
                    onClick={() => { setCursor({ y: cursor.y, m }); setView('days'); }}>
                    {label.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          )}

          {view === 'years' && (
            <div className="dp-grid dp-years">
              {years.map((y) => {
                const cls = ['dp-cell', selected?.y === y && 'selected', y === new Date().getFullYear() && 'today'].filter(Boolean).join(' ');
                return (
                  <button key={y} type="button" className={cls} disabled={y < minY || y > maxY}
                    onClick={() => { setCursor({ y, m: cursor.m }); setView('months'); }}>
                    {y}
                  </button>
                );
              })}
            </div>
          )}

          <div className="dp-foot">
            {showToday && !outOfRange(today) ? (
              <button type="button" className="dp-link" onClick={() => { commit(today); setOpen(false); }}>Сьогодні</button>
            ) : <span />}
            {clearable && current && (
              <button type="button" className="dp-link muted" onClick={() => { commit(''); setOpen(false); }}>Очистити</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
