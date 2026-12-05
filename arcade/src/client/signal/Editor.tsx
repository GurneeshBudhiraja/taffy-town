import type { Plan } from '../../shared/signal/plan';

// Placeholder: replaced in the player-made-levels phase.
export const Editor = ({ onClose }: { base: Plan; onClose: () => void }) => (
  <div className="fb">
    <button className="ghostBtn" onClick={onClose}>
      Back
    </button>
  </div>
);
