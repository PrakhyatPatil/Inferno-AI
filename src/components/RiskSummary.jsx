import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import StatusBadge from './StatusBadge.jsx';

function formatDateTime(dateStr) {
  const date = new Date(dateStr + '+05:30');
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

function getCancellationCause(firstRisk, scenario, state) {
  if (!firstRisk) return null;

  const deliveries = scenario.deliveries.filter(d =>
    d.location === firstRisk.location &&
    d.eta <= firstRisk.due &&
    state.cancelled && d.supplier === scenario.supplier &&
    (() => {
      const dayMs = 86_400_000;
      const start = Date.parse(scenario.start + 'T00:00Z');
      const dispatch = Date.parse(d.dispatch.slice(0, 10) + 'T00:00Z');
      const daysSinceStart = (dispatch - start) / dayMs;
      return daysSinceStart >= 0 && daysSinceStart < scenario.days;
    })()
  );

  if (deliveries.length) {
    return `Cancelled inbound ${deliveries.map(d => d.id).join(', ')}`;
  }
  return 'Insufficient available stock by deadline';
}

function RiskSummary() {
  const { scenario, state, board, name } = useDesk();

  if (!scenario || !board.length) return null;

  const risks = board.filter(order => order.atRisk);
  const firstRisk = risks[0];

  if (!firstRisk) {
    return (
      <div className="brief">
        <strong className="brief-count">0 / {board.length}</strong>
        <div>
          <strong>No pickups at risk</strong>
          <p>All scheduled pickups are covered.</p>
        </div>
        <p className="brief-detail">
          {board.length} of {board.length} projected on-time pickups
        </p>
      </div>
    );
  }

  const cause = getCancellationCause(firstRisk, scenario, state);

  return (
    <div className="brief has-risk">
      <strong className="brief-count">{risks.length} / {board.length}</strong>
      <div>
        <strong>pickups at risk</strong>
        <p>
          First shortage · {name(firstRisk.location)} · {firstRisk.id} ·{' '}
          {formatDateTime(firstRisk.due)} · {firstRisk.units - firstRisk.available} units short
        </p>
      </div>
      <p className="brief-detail">
        {firstRisk.units} required · {firstRisk.available} available · {cause}
      </p>
    </div>
  );
}

export default RiskSummary;