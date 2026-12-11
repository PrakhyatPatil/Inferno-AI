import React from 'react';
import { useDesk } from '../context/DeskContext.jsx';

function ShopSelector() {
  const { shops, state, performAction } = useDesk();

  if (!shops.length) return null;

  const handleChange = (e) => {
    const shopId = e.target.value;
    dispatch({ type: 'SET_SHOP', payload: shopId });
    performAction.refresh();
  };

  // We need to use the dispatch from context
  const { dispatch } = useDesk();

  return (
    <div className="inline-field">
      <label htmlFor="shop-location">Shop</label>
      <select
        id="shop-location"
        value={state.shop}
        onChange={handleChange}
        disabled={state.busy}
      >
        {shops.map(shop => (
          <option key={shop.id} value={shop.id}>
            {shop.name}
          </option>
        ))}
      </select>
    </div>
  );
}

export default ShopSelector;