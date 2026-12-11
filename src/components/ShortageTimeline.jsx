import React, { useRef, useEffect } from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import StatusBadge from './StatusBadge.jsx';
import { formatDate, formatTime } from '../utils/format.js';

function ShortageTimeline() {
  const { scenario, board, shops, name } = useDesk();
  const gridRef = useRef(null);

  if (!scenario || !shops.length) return null;

  // Get timeline days
  const dayMs = 86_400_000;
  const start = Date.parse(scenario.start + 'T00:00Z');
  const days = new Set(board.map(o => o.due.slice(0, 10)));
  for (let offset = 0; offset < scenario.days; offset++) {
    days.add(new Date(start + offset * dayMs).toISOString().slice(0, 10));
  }
  const sortedDays = [...days].sort();

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!gridRef.current) return;
      const cells = gridRef.current.querySelectorAll('[data-day][data-shop]');
      const current = document.activeElement;
      const index = Array.from(cells).indexOf(current);
      if (index === -1) return;

      let newIndex = index;
      const cols = sortedDays.length + 1; // +1 for shop column

      switch (e.key) {
        case 'ArrowRight':
          newIndex = Math.min(index + 1, cells.length - 1);
          break;
        case 'ArrowLeft':
          newIndex = Math.max(index - 1, 0);
          break;
        case 'ArrowDown':
          newIndex = Math.min(index + cols, cells.length - 1);
          break;
        case 'ArrowUp':
          newIndex = Math.max(index - cols, 0);
          break;
        default:
          return;
      }
      e.preventDefault();
      cells[newIndex]?.focus();
    };

    gridRef.current?.addEventListener('keydown', handleKeyDown);
    return () => gridRef.current?.removeEventListener('keydown', handleKeyDown);
  }, [sortedDays.length]);

  return (
    <section className="panel" aria-label="Shortage timeline by shop and date">
      <h2 className="panel-title">Shortage timeline · before proposed recovery</h2>
      <div className="table-scroll" ref={gridRef} role="region" tabIndex={0} aria-label="Shortage timeline by shop and date">
        <table className="timeline">
          <thead>
            <tr>
              <th scope="col" className="location">Shop</th>
              {sortedDays.map(day => (
                <th key={day} scope="col">
                  <div className="day-label">
                    <span>{formatDate(day)}</span>
                    <strong>{formatDate(day).split(', ')[1] || ''}</strong>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shops.map(shop => {
              const orders = board.filter(o => o.location === shop.id);
              return (
                <tr key={shop.id}>
                  <th scope="row" className="location">{name(shop.id)}</th>
                  {sortedDays.map(day => {
                    const pickups = orders.filter(o => o.due.slice(0, 10) === day);
                    return (
                      <td key={day} className="day-cell" data-day={day} data-shop={shop.id}>
                        {pickups.map(order => (
                          <div
                            key={order.id}
                            className={`slot ${order.atRisk ? 'risk' : 'covered'}`}
                            tabIndex={0}
                            data-day={day}
                            data-shop={shop.id}
                          >
                            <div className="slot-id">
                              <strong>{order.id}</strong>
                              <time>{formatTime(order.due)}</time>
                            </div>
                            <span>
                              {order.atRisk
                                ? `${order.units - order.available} units short`
                                : `${order.units} units covered`}
                            </span>
                          </div>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default ShortageTimeline;