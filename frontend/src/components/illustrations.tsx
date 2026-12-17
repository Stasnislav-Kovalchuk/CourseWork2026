import type { ReactNode } from 'react';

/** Лінійні SVG-іконки (24×24) для спеціалізацій та фіч. */
const svg = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const Icons = {
  heart: svg(
    <>
      <path d="M12 20s-7-4.4-9.2-8.7C1.3 8.4 3 5 6.4 5c2 0 3.3 1.1 4.1 2.4.6.9 2.4.9 3 0C14.3 6.1 15.6 5 17.6 5 21 5 22.7 8.4 21.2 11.3 19 15.6 12 20 12 20z" />
      <path d="M3.5 12.5h4l1.6-2.5 2.4 5 1.8-3h7" />
    </>,
  ),
  brain: svg(
    <>
      <path d="M11 4.5a3 3 0 0 0-5 1.8A3 3 0 0 0 4 11a3 3 0 0 0 1 4.8A3.2 3.2 0 0 0 11 18V4.5z" />
      <path d="M13 4.5a3 3 0 0 1 5 1.8A3 3 0 0 1 20 11a3 3 0 0 1-1 4.8A3.2 3.2 0 0 1 13 18V4.5z" />
      <path d="M8 9.5c1 0 1.6.6 1.6 1.6M16 9.5c-1 0-1.6.6-1.6 1.6" />
    </>,
  ),
  eye: svg(
    <>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>,
  ),
  ear: svg(
    <>
      <path d="M7 9a5 5 0 1 1 10 0c0 3.2-3 4-3 7a3 3 0 0 1-6 .2" />
      <path d="M10 9.5a2 2 0 1 1 4 0c0 1.2-1 1.6-1.4 2.4" />
    </>,
  ),
  child: svg(
    <>
      <circle cx="12" cy="13" r="7.5" />
      <path d="M9.3 15.2c.7.7 1.6 1 2.7 1s2-.3 2.7-1" />
      <path d="M9.5 11.5h.01M14.5 11.5h.01" strokeWidth="2.6" />
      <path d="M12 5.5c-1.2-1.2-.2-3 1.3-2.5" />
    </>,
  ),
  drop: svg(
    <>
      <path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z" />
      <path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" />
    </>,
  ),
  stethoscope: svg(
    <>
      <path d="M5 3v5a4 4 0 0 0 8 0V3" />
      <path d="M9 12v2.5a5.5 5.5 0 0 0 11 0V12" />
      <circle cx="20" cy="10" r="2" />
    </>,
  ),
  flask: svg(
    <>
      <path d="M9 3h6M10 3v6l-5.2 9A2 2 0 0 0 6.5 21h11a2 2 0 0 0 1.7-3L14 9V3" />
      <path d="M7.3 15h9.4" />
    </>,
  ),
  plus: svg(<path d="M12 5v14M5 12h14" />),
  check: svg(<path d="M5 12.5l4.5 4.5L19 7.5" />),
  bell: svg(
    <>
      <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </>,
  ),
  calendar: svg(
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>,
  ),
  shield: svg(
    <>
      <path d="M12 3l7 3v5.5c0 4.4-3 7.8-7 9.5-4-1.7-7-5.1-7-9.5V6l7-3z" />
      <path d="M9 12l2 2 4-4" />
    </>,
  ),
  chart: svg(
    <>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </>,
  ),
};

/** Іконка для спеціалізації (за ключовими словами назви). */
const SPEC_ICONS: { match: RegExp; icon: keyof typeof Icons }[] = [
  { match: /кардіо/i, icon: 'heart' },
  { match: /невро/i, icon: 'brain' },
  { match: /офтальм|окул/i, icon: 'eye' },
  { match: /отолар|лор/i, icon: 'ear' },
  { match: /педіатр/i, icon: 'child' },
  { match: /дерма/i, icon: 'drop' },
  { match: /терапевт/i, icon: 'stethoscope' },
  { match: /ендокрин/i, icon: 'flask' },
];

export function SpecIcon({ name, size = 56 }: { name: string; size?: number }) {
  const icon = SPEC_ICONS.find((s) => s.match.test(name))?.icon ?? 'plus';
  return (
    <span className="spec-icon" style={{ width: size, height: size }}>
      {Icons[icon]}
    </span>
  );
}
