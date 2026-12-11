import React, { useState } from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import { explainDecision } from '../utils/explainDecision.js';

function LocalAssistant() {
  const { scenario, state, decision, chosen, name, format, when } = useDesk();
  const [answer, setAnswer] = useState(null);

  if (!scenario || !decision) {
    return (
      <section className="agent-panel">
        <h3>Local planning assistant</h3>
        <div className="agent-actions">
          <button className="btn btn-secondary" disabled>Why this pickup misses</button>
          <button className="btn btn-secondary" disabled>Extra budget for full recovery</button>
          <button className="btn btn-secondary" disabled>Effect of protecting an order</button>
        </div>
        <div className="agent-answer">
          Choose a question to inspect the current projection.
        </div>
      </section>
    );
  }

  const handleQuery = (intent) => {
    if (!decision || !chosen) return;
    const result = explainDecision(intent, decision, chosen, scenario, name, format, when);
    setAnswer(result);
  };

  const renderAnswer = () => {
    if (!answer) {
      return <p>Choose a question to inspect the current projection.</p>;
    }

    return (
      <>
        <p>{answer.text}</p>
        {(answer.orders || answer.quotes) && (
          <div className="evidence-links">
            Evidence:
            {(answer.orders || []).map(id => (
              <a key={id} href={`#order-${id}`}>{id}</a>
            ))}
            {(answer.quotes || []).map(id => (
              <a key={id} href={`#eta-${id}`}>{id}</a>
            ))}
          </div>
        )}
      </>
    );
  };

  return (
    <section className="agent-panel">
      <h3>Local planning assistant</h3>
      <div className="agent-actions">
        <button
          className="btn btn-secondary"
          onClick={() => handleQuery('why')}
          disabled={!decision || state.dirty?.budget || state.dirty?.priority || Object.values(state.dirty?.etas || {}).some(v => v)}
        >
          Why this pickup misses
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => handleQuery('budget')}
          disabled={!decision || state.dirty?.budget || state.dirty?.priority || Object.values(state.dirty?.etas || {}).some(v => v)}
        >
          Extra budget for full recovery
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => handleQuery('protect')}
          disabled={!decision || state.dirty?.budget || state.dirty?.priority || Object.values(state.dirty?.etas || {}).some(v => v)}
        >
          Effect of protecting an order
        </button>
      </div>
      <div className="agent-answer" role="status">
        {renderAnswer()}
      </div>
    </section>
  );
}

export default LocalAssistant;