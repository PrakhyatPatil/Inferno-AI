import React from 'react';

function SimulationBanner() {
  return (
    <aside className="simulation-banner" aria-label="Simulation and local forecasting">
      <span>
        <strong>Simulated scenario · Organizer-provided data</strong> · Estimated arrivals and simulated staff actions.
      </span>
      <a href="/outlook.html">Warehouse demand &amp; shortage outlook</a>
    </aside>
  );
}

export default SimulationBanner;