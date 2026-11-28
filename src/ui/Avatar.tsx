import { OBSERVERS, type ObserverId } from '../physics/world';

/** A small helmeted crew portrait in the vessel's colour. */
export function Avatar({ id, size = 40, glow = false }: { id: ObserverId; size?: number; glow?: boolean }) {
  const c = OBSERVERS[id].color;
  const gid = `av-${id}`;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={glow ? { filter: `drop-shadow(0 0 6px ${c})` } : undefined}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c} stopOpacity="0.55" />
          <stop offset="1" stopColor="#140c30" stopOpacity="0.95" />
        </linearGradient>
        <clipPath id={`${gid}-clip`}>
          <path d="M6 0H40V34L34 40H0V6Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${gid}-clip)`}>
        <rect width="40" height="40" fill={`url(#${gid})`} />
        {/* shoulders */}
        <path d="M4 42 C5 31 12 27 20 27 C28 27 35 31 36 42Z" fill={c} opacity="0.85" />
        <path d="M14 29 L20 34 L26 29" stroke="#140c30" strokeWidth="1.4" fill="none" opacity="0.6" />
        {/* helmet */}
        <circle cx="20" cy="17" r="10" fill="#f3efff" opacity="0.92" />
        <circle cx="20" cy="17" r="10" fill="none" stroke={c} strokeWidth="1.5" />
        {/* visor */}
        <path d="M12.5 15.5 C13 11.5 27 11.5 27.5 15.5 C27.8 20 24 22 20 22 C16 22 12.2 20 12.5 15.5Z" fill="#160d36" />
        <path d="M15 14 C16.5 12.8 19 12.6 21 12.9" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        <circle cx="25" cy="17.5" r="1.1" fill={c} />
      </g>
      <path d="M6 0.5H39.5V34L34 39.5H0.5V6Z" fill="none" stroke={c} strokeOpacity="0.6" />
    </svg>
  );
}
