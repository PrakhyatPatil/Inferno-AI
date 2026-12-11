import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import { Table } from './Table.jsx';
import StatusBadge from './StatusBadge.jsx';
import { formatDateTime } from '../utils/format.js';

function OrderLedger() {
  const { scenario, state, decision, chosen, name } = useDesk();

  const orders = chosen?.orders ?? decision?.baseline?.orders ?? [];

  if (!orders.length) {
    return (
      <div className="order-ledger">
        <p className="empty">No pickup commitments.</p>
      </div>
    );
  }

  const headers = ['Order', 'Shop', 'Deadline (IST)', 'Units', 'Available', 'Projected outcome'];

  const rows = orders.map(order => {
    const variant = order.atRisk ? 'risk' : 'covered';
    const shortage = order.atRisk ? order.units - order.available : 0;
    const label = order.atRisk ? `At risk · short ${shortage}` : 'On time';

    return (
      <tr key={order.id}>
        <td data-label="Order" className="code" id={`order-${order.id}`} tabIndex={-1}>
          {order.id}
        </td>
        <td data-label="Shop">{name(order.location)}</td>
        <td data-label="Deadline (IST)">{formatDateTime(order.due)}</td>
        <td data-label="Units" className="number">{order.units}</td>
        <td data-label="Available" className="number">{order.available}</td>
        <td data-label="Projected outcome">
          <StatusBadge variant={variant} shortage={shortage}>{label}</StatusBadge>
        </td>
      </tr>
    );
  });

  return (
    <div className="order-ledger">
      <Table headers={headers} rows={rows} caption="Projected pickup outcomes" className="responsive-ledger" />
    </div>
  );
}

export default OrderLedger;