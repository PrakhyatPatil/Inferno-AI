import React, { useState, useEffect } from 'react';
import { useDesk } from '../context/DeskContext.jsx';

function ManagerInputs() {
  const { scenario, state, performAction, dispatch } = useDesk();
  const { dirty, setDirty } = useDesk(); // We'll use the dirty state from context

  const [budget, setBudget] = useState(scenario?.budget || 0);
  const [priority, setPriority] = useState(state?.priority || '');
  const [etas, setEtas] = useState({});
  const [feedback, setFeedback] = useState('');

  // Initialize ETAs from scenario quotes
  useEffect(() => {
    if (scenario?.quotes) {
      const initialEtas = {};
      scenario.quotes.forEach(q => {
        initialEtas[q.id] = q.eta;
      });
      setEtas(initialEtas);
    }
  }, [scenario]);

  // Check if inputs are dirty (changed from applied values)
  const isDirty = dirty?.budget || dirty?.priority || Object.keys(dirty?.etas || {}).some(k => dirty.etas[k]);

  const handleApply = async () => {
    if (!budget || budget < 0) {
      setFeedback('Enter a nonnegative budget with up to two decimal places.');
      return;
    }
    if (scenario?.quotes && scenario.quotes.some(q => !etas[q.id])) {
      setFeedback('Enter an estimated arrival for each quote.');
      return;
    }

    setFeedback('Applying inputs…');
    try {
      const ok = await performAction.applyInputs(budget, priority, etas);
      if (ok) {
        setFeedback('Inputs applied.');
        dispatch({ type: 'SET_DIRTY', payload: { budget: false, priority: false, etas: {} } });
      } else {
        setFeedback('Failed to apply inputs. See error above.');
      }
    } catch (error) {
      setFeedback('Cannot apply inputs: ' + error.message);
    }
  };

  const handleBudgetChange = (e) => {
    const value = e.target.value;
    setBudget(value === '' ? '' : Number(value));
    dispatch({ type: 'SET_DIRTY', payload: { budget: true } });
  };

  const handlePriorityChange = (e) => {
    setPriority(e.target.value);
    dispatch({ type: 'SET_DIRTY', payload: { priority: true } });
  };

  const handleEtaChange = (quoteId, value) => {
    setEtas(prev => ({ ...prev, [quoteId]: value }));
    const newDirtyEtas = { ...dirty?.etas, [quoteId]: true };
    dispatch({ type: 'SET_DIRTY', payload: { etas: newDirtyEtas } });
  };

  if (!scenario) return null;

  return (
    <form className="manager-inputs" onSubmit={e => e.preventDefault()}>
      <div className="manager-fields">
        <div className="field">
          <label htmlFor="recovery-budget">Recovery budget (₹, total)</label>
          <input
            id="recovery-budget"
            type="number"
            min="0"
            step="0.01"
            required
            value={budget}
            onChange={handleBudgetChange}
            disabled={state.busy}
          />
        </div>

        <div className="field">
          <label htmlFor="protected-pickup">Pickup to protect</label>
          <select
            id="protected-pickup"
            value={priority}
            onChange={handlePriorityChange}
            disabled={state.busy}
          >
            <option value="">Automatic · first missed in cheapest plan</option>
            {scenario.orders.map(o => (
              <option key={o.id} value={o.id}>
                {o.id} · {name(o.location)}
              </option>
            ))}
          </select>
        </div>

        {scenario.quotes.map(quote => (
          <div key={quote.id} className="field">
            <label htmlFor={`eta-${quote.id}`}>{quote.id} estimated arrival (IST)</label>
            <input
              id={`eta-${quote.id}`}
              type="datetime-local"
              required
              value={etas[quote.id] || ''}
              onChange={e => handleEtaChange(quote.id, e.target.value)}
              disabled={state.busy}
            />
          </div>
        ))}
      </div>

      <div className="manager-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleApply}
          disabled={state.busy || !isDirty}
        >
          Apply inputs
        </button>
        <small className="muted">
          Apply before reviewing. Unapplied edits are discarded when changing workspace.
        </small>
      </div>

      <p id="recovery-input-feedback" className="input-feedback" role="status" aria-live="polite">
        {feedback}
      </p>
    </form>
  );
}

function name(id) {
  const names = {
    rau: 'Rau shop',
    vijay: 'Vijay Nagar shop',
    depot: 'Indore warehouse',
    'Central Cable Supply': 'Central Cable Supply',
    'Palasia Electrical Wholesale': 'Palasia Electrical Wholesale',
  };
  return names[id] || id;
}

export default ManagerInputs;