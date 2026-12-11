import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import PlanCard from '../motion/PlanCard.jsx';
import { format } from '../utils/format.js';

function PlanComparison() {
  const { scenario, state, decision, performAction } = useDesk();

  if (!scenario || !decision || !decision.options) return null;

  const options = decision.options;
  const totalUnits = scenario.orders.reduce((sum, o) => sum + o.units, 0);
  const name = (id) => {
    const names = { rau: 'Rau shop', vijay: 'Vijay Nagar shop', depot: 'Indore warehouse' };
    return names[id] || id;
  };

  // Find the currently selected policy
  const selectedPolicy = state.policy || (options.find(o => o.policy === 'cheapest')?.policy || options[0]?.policy);

  return (
    <fieldset className="plan-options">
      <legend>Choose a recovery plan</legend>
      {options.length === 0 ? (
        <p className="empty">{decision.budgetReason || 'No feasible recovery plan.'}</p>
      ) : (
        options.map(option => {
          const plan = option.plan;
          const isSelected = option.policy === selectedPolicy;
          const isProtect = option.policy === 'protect';
          const label = isProtect
            ? `Protect ${decision.protection?.orderId}`
            : 'Most pickups · lowest cost';

          return (
            <PlanCard
              key={option.policy}
              id={`policy-${option.policy}`}
              selected={isSelected}
              onSelect={() => {
                // Update policy in state
                // This would be handled by the parent workspace
              }}
              disabled={state.dirty?.budget || state.dirty?.priority || Object.values(state.dirty?.etas || {}).some(v => v)}
            >
              <div className="card-heading">
                <input
                  type="radio"
                  name="recovery-plan"
                  value={option.policy}
                  checked={isSelected}
                  onChange={() => {}}
                  disabled={state.dirty?.budget || state.dirty?.priority || Object.values(state.dirty?.etas || {}).some(v => v)}
                />
                <strong>{label}</strong>
              </div>
              <strong className="plan-price">₹{plan.spend.toLocaleString()}</strong>
              <small className="muted">Additional recovery spend</small>
              <div className="plan-stats">
                <span>Projected on-time pickups</span>
                <strong>{plan.coveredCount} / {plan.totalOrders}</strong>
                <span>Units on time</span>
                <strong>{plan.unitsOnTime.toLocaleString()} / {totalUnits.toLocaleString()}</strong>
              </div>
              <p className={`plan-outcome ${plan.missedOrderIds.length ? 'risk' : 'covered'}`}>
                {plan.missedOrderIds.length
                  ? `Still at risk: ${plan.missedOrderIds.map(id => `${id} · ${name(scenario.orders.find(o => o.id === id)?.location)}`).join(', ')}`
                  : 'All pickups projected on time'}
              </p>
            </PlanCard>
          );
        })}
      )}
    </fieldset>
  );
}

export default PlanComparison;