import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';

function Toolbar() {
  const { workspace, performAction, state } = useDesk();

  const handleWorkspaceChange = (e) => {
    performAction.refresh();
    // The workspace change is handled by the select's onChange in the parent
  };

  return (
    <>
      <a className="brand" href="./">
        <span className="brand-mark" aria-hidden="true"></span>
        Save the Orders
      </a>
      <div className="workspace-switcher">
        <label htmlFor="workspace-switch">Switch workspace</label>
        <select
          id="workspace-switch"
          value={workspace}
          onChange={(e) => {
            // Dispatch workspace change via context
            const event = new CustomEvent('workspace-change', { detail: e.target.value });
            window.dispatchEvent(event);
          }}
          disabled={state.busy}
        >
          <option value="purchasing">Purchasing</option>
          <option value="shop">Shop staff</option>
          <option value="warehouse">Warehouse</option>
          <option value="outlook">Warehouse outlook</option>
        </select>
      </div>
    </>
  );
}

export default Toolbar;