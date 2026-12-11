import React, { useEffect, useState } from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import RiskSummary from '../components/RiskSummary.jsx';
import ManagerInputs from '../components/ManagerInputs.jsx';
import PlanComparison from '../components/PlanComparison.jsx';
import OrderLedger from '../components/OrderLedger.jsx';
import LocalAssistant from '../components/LocalAssistant.jsx';
import ReviewPanelContent from '../components/ReviewPanelContent.jsx';
import ShortageTimeline from '../components/ShortageTimeline.jsx';
import { planScenario } from '../utils/planScenario.js';

function PurchasingWorkspace() {
  const { scenario, state, board, shops, warehouses, name, performAction, dispatch } = useDesk();
  const [showReview, setShowReview] = useState(false);
  const [decision, setDecision] = useState(null);

  // Compute decision when state changes
  useEffect(() => {
    if (!scenario) return;
    try {
      const result = planScenario(scenario, state);
      setDecision(result);
      dispatch({ type: 'SET_DECISION', payload: result });
    } catch (error) {
      console.error('Plan calculation failed:', error);
      setDecision(null);
      dispatch({ type: 'SET_DECISION', payload: null });
    }
  }, [scenario, state.revision, state.cancelled, state.priority, state.budget, state.dispatches]);

  const handleReview = () => {
    if (decision && decision.options.length > 0) {
      setShowReview(true);
    }
  };

  const handleBack = () => {
    setShowReview(false);
  };

  // Render different views based on state
  if (!scenario) {
    return <div>Loading scenario...</div>;
  }

  const isNormal = !state.cancelled;
  const isCancelled = state.cancelled;

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Purchasing</h1>
          <p className="muted">
            {isNormal
              ? `${scenario.supplier} · Dispatches scheduled`
              : `${scenario.supplier} · ${scenario.days}-day dispatch pause`}
          </p>
        </div>
        <button
          className={`btn ${isNormal ? 'btn-primary' : 'btn-primary'}`}
          onClick={() => performAction.toggleSupplier()}
          disabled={state.busy}
        >
          {isNormal ? 'Record supplier cancellation' : 'Reset supplier status'}
        </button>
      </div>

      <RiskSummary />

      <ManagerInputs />

      {decision && decision.options.length > 0 && (
        <>
          <PlanComparison />
          <OrderLedger />
          <LocalAssistant />
          {showReview && <ReviewPanelContent onClose={handleBack} />}
        </>
      )}

      <ShortageTimeline />

      <div className="columns">
        <section className="panel" aria-label="Supplier deliveries">
          <h2 className="panel-title">Supplier deliveries</h2>
          {scenario.deliveries.length > 0 ? (
            <ul className="ledger">
              {scenario.deliveries.map(delivery => (
                <li key={delivery.id}>
                  <div>
                    <strong className="code">{delivery.id}</strong>
                    <small>{name(delivery.location)}</small>
                  </div>
                  <div className="ledger-end">
                    <StatusBadge
                      variant={
                        deliveryCancelled(delivery, scenario, state.cancelled)
                          ? 'risk'
                          : 'covered'
                      }
                    >
                      {deliveryCancelled(delivery, scenario, state.cancelled) ? 'Cancelled' : delivery.status}
                    </StatusBadge>
                    <small>
                      {delivery.units} units · {formatDateTime(delivery.eta)}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">No supplier deliveries.</p>
          )}
        </section>

        <section className="panel" aria-label="Recovery quotes">
          <h2 className="panel-title">Recovery quotes</h2>
          <p className="panel-note">
            Budget: ₹{scenario.budget.toLocaleString()} · Dispatched: ₹{state.dispatches.reduce((sum, d) => sum + d.cost, 0).toLocaleString()}
          </p>
          {scenario.quotes.length > 0 ? (
            <ul className="ledger">
              {scenario.quotes.map(quote => (
                <li key={quote.id}>
                  <div>
                    <strong>{name(quote.source)}</strong>
                    <small>{quote.kind} · {quote.id}</small>
                    <small>{quote.destinations.map(name).join(' / ')}</small>
                  </div>
                  <div className="ledger-end">
                    <strong>₹{quote.costPerUnit.toLocaleString()} / unit</strong>
                    <small>{quote.capacity} total · {formatDateTime(quote.eta)}</small>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">No quotes available.</p>
          )}
        </section>
      </div>

      <button className="btn btn-secondary" id="full-reset" onClick={() => performAction.resetDemo()}>
        Reset full demo…
      </button>
    </>
  );
}

// Helper functions
function deliveryCancelled(delivery, scenario, cancelled) {
  if (!cancelled || delivery.supplier !== scenario.supplier || delivery.status !== 'scheduled') return false;
  const dayMs = 86_400_000;
  const start = Date.parse(scenario.start + 'T00:00Z');
  const dispatch = Date.parse(delivery.dispatch.slice(0, 10) + 'T00:00Z');
  const daysSinceStart = (dispatch - start) / dayMs;
  return daysSinceStart >= 0 && daysSinceStart < scenario.days;
}

function formatDateTime(dateStr) {
  const date = new Date(dateStr + '+05:30');
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

export default PurchasingWorkspace;