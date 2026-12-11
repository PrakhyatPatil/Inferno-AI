import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import StockTable from '../components/StockTable.jsx';
import DispatchForm from '../components/DispatchForm.jsx';
import DispatchLog from '../components/DispatchLog.jsx';
import StockProjectionChart from '../charts/StockProjectionChart.jsx';
import { format, when, name as formatName } from '../utils/format.js';
import { dispatchSpend } from '../utils/dispatch.js';

function WarehouseWorkspace() {
  const { scenario, state, warehouses, name, performAction } = useDesk();

  if (!scenario) return <div>Loading...</div>;

  const spend = dispatchSpend(state.dispatches);

  return (
    <>
      <div className="page-heading">
        <h1>Warehouse dispatch</h1>
        <p className="muted">
          {scenario.product} · {format(scenario.budget - spend)} budget remaining
        </p>
      </div>

      <div className="columns warehouse-columns">
        <StockTable />
        <DispatchForm />
      </div>

      <DispatchLog />

      <StockProjectionChart />
    </>
  );
}

export default WarehouseWorkspace;