import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import StatusBadge from './StatusBadge.jsx';
import { formatDateTime, name as formatName } from '../utils/format.js';

function IncomingTransfers() {
  const { state, name } = useDesk();

  const receipts = state.dispatches.filter(d => d.location === state.shop);

  if (!receipts.length) {
    return (
      <section className="panel" aria-label="Warehouse transfers">
        <h2 className="panel-title">Warehouse transfers</h2>
        <p className="empty">No manual transfers to this shop.</p>
      </section>
    );
  }

  const received = receipts.filter(r => r.status === 'received').reduce((n, r) => n + r.units, 0);
  const expected = receipts.filter(r => r.status !== 'received').reduce((n, r) => n + r.units, 0);

  return (
    <section className="panel" aria-label="Warehouse transfers">
      <h2 className="panel-title">Warehouse transfers</h2>
      <p className="panel-note">
        {received} units marked received · {expected} units still expected. Pickup projections use each receipt's estimated ETA.
      </p>
      <ul className="ledger">
        {receipts.map(receipt => (
          <li key={receipt.id}>
            <div>
              <strong className="code">{receipt.id}</strong>
              <small>{formatName(receipt.source)}</small>
            </div>
            <div className="ledger-end">
              <strong>{receipt.units} units</strong>
              <small>ETA {formatDateTime(receipt.eta)} · {receipt.status}</small>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default IncomingTransfers;