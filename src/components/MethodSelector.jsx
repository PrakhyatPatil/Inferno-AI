import React, { useState } from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import PlanCard from '../motion/PlanCard.jsx';

const METHODS = [
  { id: 'historical-average', label: 'Historical average' },
  { id: 'seasonal-naive', label: 'Seasonal naive' },
  { id: 'ridge', label: 'Local ridge regression' },
  { id: 'adaptive-seasonal', label: 'Adaptive seasonal regression' },
];

function MethodSelector() {
  const { state, dispatch } = useDesk();
  const [selectedMethod, setSelectedMethod] = useState(state.demandMethod || 'adaptive-seasonal');

  const handleChange = (methodId) => {
    setSelectedMethod(methodId);
    dispatch({ type: 'SET_DEMAND_METHOD', payload: methodId });
  };

  return (
    <section className="panel" aria-label="Forecast method selector">
      <h2 className="panel-title">Forecast method</h2>
      <fieldset className="plan-options" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        <legend>Choose a forecast method</legend>
        {METHODS.map(method => (
          <PlanCard
            key={method.id}
            id={`method-${method.id}`}
            selected={selectedMethod === method.id}
            onSelect={() => handleChange(method.id)}
          >
            <strong>{method.label}</strong>
          </PlanCard>
        ))}
      </fieldset>
    </section>
  );
}

export default MethodSelector;