import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';

function formatDateRange(scenario, board) {
  if (!scenario || !board.length) return '';

  const dayMs = 86_400_000;
  const start = Date.parse(scenario.start + 'T00:00Z');
  const days = new Set(board.map(o => o.due.slice(0, 10)));
  for (let offset = 0; offset < scenario.days; offset++) {
    days.add(new Date(start + offset * dayMs).toISOString().slice(0, 10));
  }
  const sortedDays = [...days].sort();
  if (!sortedDays.length) return '';

  const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  return `${dateFmt.format(new Date(sortedDays[0] + 'T00:00+05:30'))} – ${dateFmt.format(new Date(sortedDays[sortedDays.length - 1] + 'T00:00+05:30'))}`;
}

function ContextBar() {
  const { scenario, board, state } = useDesk();

  if (!scenario) return null;

  const dateRange = formatDateRange(scenario, board);

  return (
    <div className="context-bar" id="context">
      <p id="scenario">{scenario.name}</p>
      <p>
        <span id="product">{scenario.product}</span>
        <span id="date-range">{dateRange}</span>
      </p>
    </div>
  );
}

export default ContextBar;