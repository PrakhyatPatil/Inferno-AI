import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import { Table } from './Table.jsx';
import StatusBadge from './StatusBadge.jsx';
import { formatDateTime } from '../utils/format.js';

function PickupQueue() {
  const { board, state, shops, name } = useDesk();

  const shop = shops.find(s => s.id === state.shop);
  if (!shop) return null;

  const orders = board.filter(order => order.location === shop.id);
  const risks = orders.filter(o => o.atRisk).length;

  const headers = ['Order', 'Pickup deadline', 'Units needed', 'Available at deadline', 'Stock check'];

  const rows = orders.map(order => [
    { children: order.id, tag: 'td', 'data-label': 'Order', className: 'code' },
    { children: formatDateTime(order.due), tag: 'td', 'data-label': 'Pickup deadline' },
    { children: String(order.units), tag: 'td', 'data-label': 'Units needed', className: 'number' },
    { children: String(order.available), tag: 'td', 'data-label': 'Available at deadline', className: 'number' },
    { children: <StatusBadge variant={order.atRisk ? 'risk' : 'covered'} shortage={order.atRisk ? order.units - order.available : 0}>{order.atRisk ? `At risk · short ${order.units - order.available}` : 'On time'}</StatusBadge>, tag: 'td', 'data-label': 'Stock check' },
  ]);

  return (
    <section className="panel" aria-label={`${shop.name} pickup commitments`}>
      <h2 className="panel-title">Pickup commitments</h2>
      <p className="panel-note">
        {orders.length - risks} covered · {risks} at risk
      </p>
      {orders.length ? (
        <Table headers={headers} rows={rows} caption={`${shop.name} pickup commitments`} className="responsive-ledger" />
      ) : (
        <p className="empty">No pickups for this shop.</p>
      )}
    </section>
  );
}

export default PickupQueue;