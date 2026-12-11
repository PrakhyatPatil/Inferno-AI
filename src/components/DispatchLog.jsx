import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import { Table } from './Table.jsx';
import { format, when, name as formatName } from '../utils/format.js';

function DispatchLog() {
  const { state, warehouses, name } = useDesk();

  const history = state.dispatches.filter(item =>
    warehouses.some(w => w.id === item.source)
  );

  if (!history.length) {
    return (
      <section className="panel" aria-label="Dispatch log">
        <h2 className="panel-title">Dispatch log</h2>
        <p className="empty">No manual dispatches this shift.</p>
      </section>
    );
  }

  const headers = ['Receipt', 'Source', 'Receiving shop', 'Estimated arrival', 'Units', 'Cost', 'Status'];

  const rows = history.map(item => [
    { children: item.id, tag: 'td', 'data-label': 'Receipt', className: 'code' },
    { children: formatName(item.source), tag: 'td', 'data-label': 'Source' },
    { children: formatName(item.location), tag: 'td', 'data-label': 'Receiving shop' },
    { children: when(item.eta), tag: 'td', 'data-label': 'Estimated arrival' },
    { children: String(item.units), tag: 'td', 'data-label': 'Units', className: 'number' },
    { children: format(item.cost), tag: 'td', 'data-label': 'Cost', className: 'number' },
    { children: item.status, tag: 'td', 'data-label': 'Status' },
  ]);

  return (
    <section className="panel" aria-label="Dispatch log">
      <h2 className="panel-title">Dispatch log</h2>
      <Table headers={headers} rows={rows} caption="Dispatch log" />
    </section>
  );
}

export default DispatchLog;