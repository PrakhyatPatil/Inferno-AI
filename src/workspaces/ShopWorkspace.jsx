import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';
import ShopSelector from '../components/ShopSelector.jsx';
import PickupQueue from '../components/PickupQueue.jsx';
import IncomingTransfers from '../components/IncomingTransfers.jsx';
import StaffTasks from '../components/StaffTasks.jsx';

function ShopWorkspace() {
  const { scenario, state, shops, name, board, performAction } = useDesk();

  if (!scenario) return <div>Loading...</div>;

  const shop = shops.find(s => s.id === state.shop);

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Shop pickup queue</h1>
          <p className="muted">{shop?.name} · {shop?.stock} units at opening</p>
        </div>
        <ShopSelector />
      </div>

      <StaffTasks />
      <IncomingTransfers />
      <PickupQueue />
    </>
  );
}

export default ShopWorkspace;