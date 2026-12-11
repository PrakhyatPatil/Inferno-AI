import React, { useEffect, useState } from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import SeriesSelector from '../components/SeriesSelector.jsx';
import MethodSelector from '../components/MethodSelector.jsx';
import DemandForecastChart from '../charts/DemandForecastChart.jsx';
import InventoryProjectionChart from '../charts/InventoryProjectionChart.jsx';
import DailyTable from '../components/DailyTable.jsx';

function OutlookWorkspace() {
  const { state, performAction, network } = useDesk();
  const [evidence, setEvidence] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Initialize default selections
  useEffect(() => {
    if (network?.warehouses?.length && !state.selectedWarehouse) {
      dispatch({ type: 'SET_SELECTED_WAREHOUSE', payload: network.warehouses[0] });
    }
    if (network?.products?.length && !state.selectedProduct) {
      dispatch({ type: 'SET_SELECTED_PRODUCT', payload: network.products[0] });
    }
  }, [network]);

  // Fetch forecast evidence
  useEffect(() => {
    const fetchEvidence = async () => {
      try {
        setLoading(true);
        const response = await fetch('/artifacts/forecast-evidence.json', { cache: 'no-store' });
        if (!response.ok) throw new Error('Forecast evidence not found');
        const data = await response.json();
        setEvidence(data);
        setError(null);
      } catch (err) {
        setError('Model training pending. Run <code>python plan.py</code> to generate forecast.');
        setEvidence(null);
      } finally {
        setLoading(false);
      }
    };

    fetchEvidence();
  }, []);

  // We need dispatch from context
  const { dispatch } = useDesk();

  return (
    <>
      <div className="page-heading">
        <h1>Warehouse demand &amp; shortage outlook</h1>
        <p className="muted">Simulated scenario · Organizer-provided grocery data · Separate from USB-C pickup commitments.</p>
      </div>

      {loading && <p className="message" role="status">Loading forecast evidence…</p>}
      {error && !loading && <p className="message error" role="alert">{error}</p>}

      {!loading && evidence && (
        <>
          <div className="columns">
            <SeriesSelector />
            <MethodSelector />
          </div>

          <DemandForecastChart />
          <InventoryProjectionChart />
          <DailyTable />
        </>
      )}
    </>
  );
}

export default OutlookWorkspace;