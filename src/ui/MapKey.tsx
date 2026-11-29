import { useState } from 'react';

const KEY = 'rs-map-key-collapsed';
function readCollapsed(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** A small, collapsible key explaining the map's symbols. */
export function MapKey() {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(KEY, next ? '1' : '0');
    } catch {
      /* per-viewer convenience only */
    }
  };
  return (
    <div className={`map-key ${collapsed ? 'collapsed' : ''}`}>
      <button className="map-key-head" onClick={toggle} aria-expanded={!collapsed}>
        <span>Map key</span>
        <span aria-hidden>{collapsed ? '▸' : '▾'}</span>
      </button>
      {!collapsed && (
        <ul>
          <li>
            <svg width="26" height="16" viewBox="0 0 26 16" aria-hidden>
              <path d="M22 8 L12 4.5 L7 1 L5.5 2 L7 6 L4 7 L4 9 L7 10 L5.5 14 L7 15 L12 11.5Z" fill="#ffb547" />
            </svg>
            <span>
              <b>Ship</b>: where it is <i>right now</i>, by your reckoning
            </span>
          </li>
          <li>
            <svg width="26" height="16" viewBox="0 0 26 16" aria-hidden>
              <circle cx="13" cy="8" r="7" fill="rgba(255,92,92,0.35)" />
              <circle cx="13" cy="8" r="3" fill="rgba(255,140,140,0.9)" />
            </svg>
            <span>
              <b>Glow</b>: what you <i>see</i>, which is old light (blue: approaching, red: moving away)
            </span>
          </li>
          <li>
            <svg width="26" height="16" viewBox="0 0 26 16" aria-hidden>
              <line x1="1" y1="8" x2="25" y2="8" stroke="rgba(255,233,163,0.5)" strokeWidth="1.5" />
              {[4, 11, 18].map((x) => (
                <circle key={x} cx={x} cy="8" r="2" fill="#ffe9a3" />
              ))}
            </svg>
            <span>
              <b>Beam</b>: that light flying to you at light speed
            </span>
          </li>
          <li>
            <svg width="26" height="16" viewBox="0 0 26 16" aria-hidden>
              <circle cx="4" cy="8" r="3" fill="none" stroke="rgba(79,227,208,0.9)" strokeWidth="1.5" />
              <circle cx="4" cy="8" r="9" fill="none" stroke="rgba(79,227,208,0.5)" strokeDasharray="2 3" />
              <circle cx="4" cy="8" r="16" fill="none" stroke="rgba(79,227,208,0.3)" strokeDasharray="2 3" />
            </svg>
            <span>
              <b>Rings</b>: yearly clock flashes spreading at light speed
            </span>
          </li>
        </ul>
      )}
    </div>
  );
}
