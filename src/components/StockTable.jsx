import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import { Table } from './Table.jsx';
import { dispatchedUnits, dispatchLimit } from '../utils/dispatch.js';
import { format } from '../utils/format.js';

function StockTable() {
  const { scenario, state, warehouses, name } = useDesk();

  if (!scenario || !warehouses.length) return null;

  const headers = ['Warehouse', 'Opening', 'Committed', 'Available'];

  const rows = warehouses.map(warehouse => {
    const used = dispatchedUnits(state.dispatches, 'source', warehouse.id);
    const available = warehouse.stock - used;
    return (
      <tr key={warehouse.id}>
        <td data-label="Warehouse">{name(warehouse.id)}</td>
        <td data-label="Opening" className="number">{warehouse.stock}</td>
        <td data-label="Committed" className="number">{used}</td>
        <td data-label="Available" className="number available">{available}</td>
      </tr>
    );
  });

  return (
    <section className="panel" aria-label="Warehouse stock">
      <h2 className="panel-title">Warehouse stock</h2>
      <Table headers={headers} rows={rows} caption="Warehouse stock" />
    </section>
  );
}

export default StockTable;