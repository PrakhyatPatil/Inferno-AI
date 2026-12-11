import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import { Table } from './Table.jsx';

function DailyTable() {
  const { evidence, state } = useDesk();

  if (!evidence) {
    return (
      <section className="panel" aria-label="Daily inventory table">
        <h2 className="panel-title">Daily inventory</h2>
        <p className="empty">Model training pending. Run <code>python plan.py</code> to generate forecast.</p>
      </section>
    );
  }

  const seriesKey = `${state.selectedWarehouse || ''},${state.selectedProduct || ''}`;
  const projection = evidence.projections?.[seriesKey];

  if (!projection || !projection.days) {
    return (
      <section className="panel" aria-label="Daily inventory table">
        <h2 className="panel-title">Daily inventory</h2>
        <p className="empty">No projection data for selected series.</p>
      </section>
    );
  }

  const headers = ['Date', 'Opening', 'Arriving', 'Demand', 'Served', 'Missed', 'Closing'];

  const rows = projection.days.map((d, i) => [
    { children: d.date, tag: 'td', 'data-label': 'Date' },
    { children: String(d.opening), tag: 'td', 'data-label': 'Opening', className: 'number' },
    { children: String(d.arriving), tag: 'td', 'data-label': 'Arriving', className: 'number' },
    { children: String(d.demand), tag: 'td', 'data-label': 'Demand', className: 'number' },
    { children: String(d.served), tag: 'td', 'data-label': 'Served', className: 'number' },
    { children: String(d.missed), tag: 'td', 'data-label': 'Missed', className: 'number', style: { backgroundColor: d.missed > 0 ? 'var(--risk-fill)' : '' } },
    { children: String(d.closing), tag: 'td', 'data-label': 'Closing', className: 'number' },
  ]);

  return (
    <section className="panel" aria-label="Daily inventory table">
      <h2 className="panel-title">Daily inventory</h2>
      <Table headers={headers} rows={rows} caption="Daily inventory projection" className="responsive-ledger" />
    </section>
  );
}

export default DailyTable;