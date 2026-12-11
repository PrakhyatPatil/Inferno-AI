// Client-side dispatch utilities (mirrors operations.mjs)

export function dispatchedUnits(dispatches, field, id) {
  return dispatches
    .filter(dispatch => dispatch[field] === id)
    .reduce((total, dispatch) => total + dispatch.units, 0);
}

export function dispatchSpend(dispatches) {
  return dispatches.reduce((total, dispatch) => total + dispatch.cost, 0);
}

export function dispatchLimit(scenario, dispatches, quote) {
  if (!scenario || !quote) return 0;

  const warehouse = scenario.locations.find(location => location.id === quote.source);
  if (!warehouse) return 0;

  const stock = warehouse.stock - dispatchedUnits(dispatches, 'source', quote.source);
  const capacity = quote.capacity - dispatchedUnits(dispatches, 'quote', quote.id);
  const budget = scenario.budget - dispatchSpend(dispatches);
  const affordable = quote.costPerUnit > 0 ? Math.floor(budget / quote.costPerUnit) : Infinity;

  return Math.max(0, Math.min(stock, capacity, affordable));
}