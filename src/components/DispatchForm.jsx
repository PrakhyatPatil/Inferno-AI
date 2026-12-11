import React, { useState, useEffect } from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import { dispatchLimit } from '../utils/dispatch.js';
import { format, when } from '../utils/format.js';

function DispatchForm() {
  const { scenario, state, warehouses, name, performAction } = useDesk();

  if (!scenario || !scenario.quotes.length) return null;

  // Filter quotes to warehouse transfer quotes
  const transferQuotes = scenario.quotes.filter(q => q.kind === 'warehouse transfer');
  if (!transferQuotes.length) return null;

  const [selectedQuote, setSelectedQuote] = useState(transferQuotes[0]);
  const [destination, setDestination] = useState(transferQuotes[0].destinations[0]);
  const [units, setUnits] = useState('');

  // Update destination when quote changes
  useEffect(() => {
    if (!selectedQuote.destinations.includes(destination)) {
      setDestination(selectedQuote.destinations[0]);
    }
    setUnits('');
  }, [selectedQuote]);

  const limit = dispatchLimit(scenario, state.dispatches, selectedQuote);
  const maxUnits = limit > 0 ? limit : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const unitsNum = parseInt(units, 10);
    if (!Number.isSafeInteger(unitsNum) || unitsNum < 1 || unitsNum > maxUnits) return;

    await performAction.recordDispatch(selectedQuote.id, destination, unitsNum);
    setUnits('');
  };

  return (
    <section className="panel" aria-label="Manual dispatch">
      <h2 className="panel-title">Manual dispatch</h2>
      <form className="dispatch-form" onSubmit={handleSubmit}>
        <div className="form-fields">
          <div className="field">
            <label htmlFor="route">Route</label>
            <select
              id="route"
              value={selectedQuote.id}
              onChange={e => setSelectedQuote(transferQuotes.find(q => q.id === e.target.value))}
              disabled={state.busy}
            >
              {transferQuotes.map(quote => (
                <option key={quote.id} value={quote.id}>
                  {name(quote.source)} · {quote.id}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="destination">Receiving shop</label>
            <select
              id="destination"
              value={destination}
              onChange={e => setDestination(e.target.value)}
              disabled={state.busy}
            >
              {selectedQuote.destinations.map(destId => (
                <option key={destId} value={destId}>{name(destId)}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="dispatch-units">Units</label>
            <input
              id="dispatch-units"
              type="number"
              min="1"
              max={String(maxUnits)}
              step="1"
              value={units}
              onChange={e => setUnits(e.target.value)}
              required
              disabled={state.busy || maxUnits === 0}
            />
          </div>
        </div>

        <p className="muted">
          ETA {when(selectedQuote.eta)} · {format(selectedQuote.costPerUnit)} / unit ·{' '}
          {maxUnits > 0 ? `Up to ${maxUnits} units` : 'No units available'}
        </p>

        <button
          type="submit"
          className="btn btn-primary"
          id="dispatch-submit"
          disabled={state.busy || maxUnits === 0}
        >
          Record dispatch
        </button>
      </form>
    </section>
  );
}

export default DispatchForm;