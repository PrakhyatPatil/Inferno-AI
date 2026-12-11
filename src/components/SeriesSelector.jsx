import React, { useState, useEffect } from 'react';
import { useDesk } from '../context/DeskContext.jsx';

function SeriesSelector() {
  const { scenario, state, network } = useDesk();
  const [selectedWarehouse, setSelectedWarehouse] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('');

  // Get unique warehouses and products from network
  const warehouses = network?.warehouses || [];
  const products = network?.products || [];

  // Initialize with first available
  useEffect(() => {
    if (warehouses.length && !selectedWarehouse) {
      setSelectedWarehouse(warehouses[0]);
    }
  }, [warehouses]);

  useEffect(() => {
    if (products.length && !selectedProduct) {
      setSelectedProduct(products[0]);
    }
  }, [products]);

  if (!warehouses.length || !products.length) {
    return (
      <section className="panel" aria-label="Series selector">
        <h2 className="panel-title">Series selector</h2>
        <p className="empty">No forecast data available.</p>
      </section>
    );
  }

  return (
    <section className="panel" aria-label="Series selector">
      <h2 className="panel-title">Series selector</h2>
      <div className="columns">
        <div className="field">
          <label htmlFor="warehouse-select">Warehouse</label>
          <select
            id="warehouse-select"
            value={selectedWarehouse}
            onChange={e => setSelectedWarehouse(e.target.value)}
          >
            {warehouses.map(w => (
              <option key={w} value={w}>{w}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="product-select">Product</label>
          <select
            id="product-select"
            value={selectedProduct}
            onChange={e => setSelectedProduct(e.target.value)}
          >
            {products.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}

export default SeriesSelector;