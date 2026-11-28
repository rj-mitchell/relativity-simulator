import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSim } from '../model/store';
import { TOURS, ctx } from '../model/tours';
import { OBSERVERS } from '../physics/world';
import { Avatar } from './Avatar';

/** The narrated caption for the current guided-tour step. */
function useNarrow() {
  const q = '(max-width: 820px)';
  const [narrow, setNarrow] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setNarrow(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return narrow;
}

/** On phones the card docks to the bottom of the screen, outside the (small) stage. */
export function TourCard() {
  const narrow = useNarrow();
  const card = <TourCardInner />;
  return narrow ? createPortal(card, document.body) : card;
}

function TourCardInner() {
  const tour = useSim((s) => s.tour);
  const world = useSim((s) => s.world);
  const { tourGo, endTour } = useSim.getState();
  if (!tour) return null;
  const steps = TOURS[tour.id];
  const st = steps[tour.step];
  const last = tour.step === steps.length - 1;
  const info = OBSERVERS[st.pov];

  if (tour.travelling) {
    return (
      <div className="tour travelling" role="status">
        <span className="tour-spin" aria-hidden />
        <span>
          Fast-forwarding to <b>{st.title}</b>
        </span>
        <button className="btn small" onClick={() => tourGo(tour.step, false)}>
          Skip ahead
        </button>
      </div>
    );
  }
  return (
    <div className="tour" role="dialog" aria-label="Guided tour">
      <div className="tour-head">
        <Avatar id={st.pov} size={30} />
        <div className="tour-meta">
          <span className="tour-step">
            Step {tour.step + 1} of {steps.length} · seen by {info.crew} on {info.name}
          </span>
          <h3>{st.title}</h3>
        </div>
        <button className="btn small ghost" onClick={endTour} aria-label="End tour">
          ✕
        </button>
      </div>
      <p>{st.text(ctx(world, st.pov, Math.max(0, st.at(world))))}</p>
      <div className="tour-foot">
        <div className="tour-dots" aria-hidden>
          {steps.map((_, i) => (
            <span key={i} className={i === tour.step ? 'on' : i < tour.step ? 'done' : ''} />
          ))}
        </div>
        <button className="btn small" onClick={() => tourGo(tour.step - 1, false)} disabled={tour.step === 0}>
          Back
        </button>
        {last ? (
          <button className="btn small primary" onClick={endTour}>
            Finish
          </button>
        ) : (
          <button className="btn small primary" onClick={() => tourGo(tour.step + 1, true)} autoFocus>
            Next
          </button>
        )}
      </div>
    </div>
  );
}
