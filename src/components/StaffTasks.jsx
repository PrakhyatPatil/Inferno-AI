import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import { formatDateTime, name as formatName } from '../utils/format.js';

function StaffTasks() {
  const { state, performAction, name } = useDesk();

  const shopId = state.shop;
  const tasks = state.tasks.filter(t =>
    ['receive', 'call'].includes(t.type) && t.location === shopId
  );

  if (!tasks.length) {
    return (
      <section className="panel" aria-label="Simulated staff tasks">
        <h2 className="panel-title">Simulated staff tasks</h2>
        <p className="empty">No simulated tasks for this workspace.</p>
      </section>
    );
  }

  return (
    <section className="panel" aria-label="Simulated staff tasks" id="staff-tasks" tabIndex={-1}>
      <h2 className="panel-title">Simulated staff tasks</h2>
      {tasks.map(task => {
        const receipt = state.dispatches.find(r => r.id === task.receiptId);
        const status = task.type === 'call' ? (task.completed ? 'completed' : 'pending')
          : (receipt?.status === 'received' ? 'completed'
            : receipt?.status === 'approved' ? 'awaiting source action'
            : 'ready to receive');

        const title = task.type === 'call'
          ? `Call customer · ${task.orderId}`
          : `${task.type === 'transfer' ? 'Transfer slip' : task.type === 'purchase' ? 'Backup booking' : 'Expected receipt'} · ${receipt?.quote}`;

        const detail = task.type === 'call'
          ? 'Revised pickup time pending confirmation.'
          : `${receipt?.units} units · ${formatName(receipt?.source)} → ${formatName(receipt?.location)} · Estimated arrival ${formatDateTime(receipt?.eta)} IST`;

        const action = task.type === 'transfer' ? ['Mark dispatched', 'dispatched']
          : task.type === 'purchase' ? ['Mark booked', 'booked']
          : task.type === 'receive' ? ['Mark received', 'received']
          : ['Mark call completed', 'completed'];

        const buttonDisabled = status === 'completed' || status === 'awaiting source action';

        return (
          <article key={task.id} className="staff-task">
            <div>
              <strong>{title}</strong>
              <p>{detail}</p>
              <small className="muted">
                {task.decisionId} · {receipt?.id || task.id} · {status}
                {receipt ? ` · Receipt status: ${receipt.status}` : ''}
              </small>
            </div>
            <button
              className="btn btn-secondary"
              disabled={buttonDisabled}
              onClick={() => performAction.advanceTask(task.id, action[1])}
            >
              {action[0]}
            </button>
          </article>
        );
      })}
    </section>
  );
}

export default StaffTasks;