import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import ReviewPanel from '../motion/ReviewPanel.jsx';
import { format, when } from '../utils/format.js';

function ReviewPanelContent() {
  const { scenario, state, decision, chosen, performAction, name } = useDesk();

  if (!scenario || !decision || !chosen) return null;

  const isOpen = true; // This would be controlled by parent

  const handleApprove = async () => {
    const policy = decision.options.find(o => o.plan.id === chosen.id)?.policy;
    await performAction.approvePlan(chosen.id, policy);
  };

  const handleReject = async () => {
    const policy = decision.options.find(o => o.plan.id === chosen.id)?.policy;
    await performAction.rejectPlan(chosen.id, policy);
  };

  const totalUnits = scenario.orders.reduce((sum, o) => sum + o.units, 0);
  const protectedOrder = decision.options.find(o => o.policy === 'protect')?.plan;
  const protectedOrderId = protectedOrder ? decision.protection?.orderId : null;

  const tasks = chosen.allocations.map(a => (
    <li key={a.quote}>
      <a href={`#eta-${a.quote}`}>{a.quote}</a> · {name(a.source)} → {name(a.location)} ·{' '}
      {a.units} units · Estimated arrival {when(a.eta)} IST · {format(a.cost)}
    </li>
  ));

  return (
    <ReviewPanel isOpen={isOpen} title="Review selected plan">
      <h3 id="review-heading" tabIndex={-1}>Review selected plan</h3>
      <p>
        {format(chosen.spend)} new spend · {format(chosen.totalSpend)} total committed if approved ·{' '}
        {format(chosen.budgetRemaining)} remaining
      </p>
      {tasks.length ? (
        <ul className="review-lines">{tasks}</ul>
      ) : (
        <p>No additional orders or transfers required.</p>
      )}
      <p>Unresolved: {chosen.missedOrderIds.join(', ') || 'None'}</p>
      <p>
        Protected order:{' '}
        {decision.options.find(o => o.policy === 'protect')?.plan === chosen
          ? decision.protection?.orderId
          : state.priority
          ? `${state.priority} (priority request; lowest-cost policy selected)`
          : 'No explicit protection'}
      </p>
      <p>
        {tasks.length * 2 + chosen.missedOrderIds.length} simulated tasks · {tasks.length} sourcing actions ·{' '}
        {tasks.length} receipts · {chosen.missedOrderIds.length} customer calls
      </p>
      <p className="muted">
        Simulated staff action preview. No resources reserved until approval. Estimated arrivals are not confirmed deliveries.
      </p>
      <div className="manager-actions">
        <button
          className="btn btn-primary"
          id="approve-plan"
          onClick={handleApprove}
          disabled={state.busy}
        >
          Approve {format(chosen.spend)} plan
        </button>
        <button className="btn btn-secondary" id="reject-plan" onClick={handleReject} disabled={state.busy}>
          Reject
        </button>
        <button className="btn btn-secondary" id="back-plan" onClick={() => {}} disabled={state.busy}>
          Back
        </button>
      </div>
      <p id="review-save-notice" className="input-feedback" role="status" aria-live="polite"></p>
    </ReviewPanel>
  );
}

export default ReviewPanelContent;