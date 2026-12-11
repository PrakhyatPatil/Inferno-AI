import React from 'react';
import { motion } from 'framer-motion';
import { barGrow } from './transitions.js';

function BudgetBar({
  committed = 0,
  proposed = 0,
  remaining = 0,
  total = 1,
  showLabels = true,
}) {
  const totalAmount = committed + proposed + remaining;
  const committedPct = totalAmount > 0 ? (committed / totalAmount) * 100 : 0;
  const proposedPct = totalAmount > 0 ? (proposed / totalAmount) * 100 : 0;
  const remainingPct = totalAmount > 0 ? (remaining / totalAmount) * 100 : 0;

  return (
    <div className="budget-bar" role="img" aria-label={`Budget: ${committed} committed, ${proposed} proposed, ${remaining} remaining`}>
      <motion.div
        className="budget-segment budget-committed"
        initial={{ width: 0 }}
        animate={{ width: `${committedPct}%` }}
        transition={barGrow}
        style={{ background: 'var(--action)' }}
        aria-hidden="true"
      />
      <motion.div
        className="budget-segment budget-proposed"
        initial={{ width: 0 }}
        animate={{ width: `${proposedPct}%` }}
        transition={barGrow}
        style={{
          background: 'repeating-linear-gradient(45deg, var(--action) 0, var(--action) 4px, transparent 4px, transparent 8px)',
        }}
        aria-hidden="true"
      />
      <div
        className="budget-segment budget-remaining"
        style={{ width: `${remainingPct}%`, background: 'var(--line)' }}
        aria-hidden="true"
      />
      {showLabels && (
        <div className="budget-labels">
          <span className="budget-label budget-label-committed">
            Committed: ₹{committed.toLocaleString()}
          </span>
          {proposed > 0 && (
            <span className="budget-label budget-label-proposed">
              Proposed: ₹{proposed.toLocaleString()}
            </span>
          )}
          <span className="budget-label budget-label-remaining">
            Remaining: ₹{remaining.toLocaleString()}
          </span>
        </div>
      )}
    </div>
  );
}

export default BudgetBar;