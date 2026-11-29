import { useState } from 'react';
import { useSim } from '../model/store';

const KEY = 'rs-welcome-seen';
function seen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
function remember() {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* per-viewer convenience only */
  }
}

/** First-visit card pointing newcomers at the guided tour. */
export function Welcome() {
  const [open, setOpen] = useState(() => !seen());
  const touring = useSim((s) => s.tour !== null);
  const startTour = useSim((s) => s.startTour);
  if (!open || touring) return null;
  const close = () => {
    remember();
    setOpen(false);
  };
  return (
    <div className="welcome" role="dialog" aria-label="Welcome">
      <span className="tour-step">Welcome aboard</span>
      <h3>Time runs differently out here</h3>
      <p>
        Ben, Ava and Kai are triplets, all 30. Ben stays on the Station while Ava and Kai fly off at nearly the speed of light. Who comes back youngest, and why?
      </p>
      <div className="welcome-actions">
        <button
          className="btn primary"
          onClick={() => {
            close();
            startTour('twins');
          }}
          autoFocus
        >
          ▶ Start the guided tour
        </button>
        <button className="btn ghost" onClick={close}>
          Explore on my own
        </button>
      </div>
    </div>
  );
}
