// Tek ikon seti: 24×24, 2px çizgi, currentColor. Emoji yerine kullanılır.
import type { JSX } from 'preact';

const P: Record<string, JSX.Element> = {
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />,
  stop: <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor" stroke="none" />,
  timer: <><circle cx="12" cy="13.5" r="7.5" /><path d="M12 9.5v4l2.5 2M9.5 2.5h5" /></>,
  pin: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0113 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>,
  trophy: <><path d="M7.5 4h9v5a4.5 4.5 0 01-9 0z" /><path d="M7.5 6H4.5a3 3 0 003 4M16.5 6h3a3 3 0 01-3 4M12 13.5V17M8.5 20.5h7M9.5 17h5" /></>,
  note: <><path d="M5 4h10l4 4v12H5z" /><path d="M15 4v4h4M8.5 12.5h7M8.5 16h5" /></>,
  bike: <><circle cx="6" cy="16" r="3.5" /><circle cx="18" cy="16" r="3.5" /><path d="M6 16l4-7h5l3 7M10 9l3 7M13.5 6h2.5" /></>,
  run: <><circle cx="14.5" cy="4.5" r="1.8" /><path d="M7 21l3.5-5.5 3 2.5V22M9.5 11.5l3-3.5 3.5 3 3 .5M12.5 8l-1 5.5M6 12l3-3" /></>,
  walk: <><circle cx="12.5" cy="4.5" r="1.8" /><path d="M10 21l2-6 3 3v3M9 12l2.5-4 3 2.5 2 3M11.5 8v5" /></>,
  swim: <><circle cx="16" cy="6" r="1.8" /><path d="M3 18c2 1.3 4 1.3 6 0s4-1.3 6 0 4 1.3 6 0M6 14l4.5-4 3 3 2.5-2" /></>,
  stairs: <path d="M3 20h5v-4.5h4.5V11H17V6.5h4" />,
  elliptical: <><circle cx="12" cy="12" r="8" /><path d="M8 12h8" /></>,
  dot: <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />,
  dumbbell: <path d="M3.5 9.5v5M6.5 7v10M17.5 7v10M20.5 9.5v5M6.5 12h11" />,
  trash: <><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" /><path d="M10 11v5.5M14 11v5.5" /></>,
  phone: <><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></>,
  upload: <path d="M12 16V4M7 9l5-5 5 5M4.5 15v4.5h15V15" />,
  download: <path d="M12 4v12M7 11l5 5 5-5M4.5 15v4.5h15V15" />,
  alert: <><path d="M12 3.5L2.5 20h19z" /><path d="M12 10v4.5M12 17.2v.3" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  bowl: <><path d="M3.5 11.5h17a8.5 8.5 0 01-17 0z" /><path d="M8 8c0-2 2-2 2-4M13 8c0-2 2-2 2-4" /></>,
  moon: <path d="M19.5 14.5A8 8 0 119.5 4.5a6.5 6.5 0 0010 10z" />,
  spark: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  chevDown: <path d="M6 9l6 6 6-6" />,
  chevLeft: <path d="M15 6l-6 6 6 6" />,
  chevRight: <path d="M9 6l6 6-6 6" />,
  more: <><circle cx="5.5" cy="12" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /><circle cx="18.5" cy="12" r="1.3" fill="currentColor" /></>,
  bell: <><path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 004 0" /></>,
  undo: <path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" />,
  pill: <><rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)" /><path d="M9.5 8l5 8" /></>,
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 18, class: cls = '', label }: { name: IconName; size?: number; class?: string; label?: string }) {
  return (
    <svg class={`icon ${cls}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' })}>
      {P[name]}
    </svg>
  );
}
