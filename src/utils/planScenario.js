// Client-side recovery planning (mirrors recovery.mjs logic)
// This is a simplified version for UI - the actual computation happens server-side

const dayMs = 86_400_000;

export function computePickupBoard(scenario, cancelled, dispatches = []) {
  function deliveryCancelled(delivery) {
    if (!cancelled || delivery.supplier !== scenario.supplier || delivery.status !== 'scheduled') return false;
    const start = Date.parse(scenario.start + 'T00:00Z');
    const dispatch = Date.parse(delivery.dispatch.slice(0, 10) + 'T00:00Z');
    const daysSinceStart = (dispatch - start) / dayMs;
    return daysSinceStart >= 0 && daysSinceStart < scenario.days;
  }

  const stock = new Map(scenario.locations.map(l => [l.id, l.stock]));
  const deliveries = scenario.deliveries.filter(d => !deliveryCancelled(d));
  const arrivals = [...deliveries, ...dispatches].sort((a, b) => a.eta.localeCompare(b.eta));
  const orders = [...scenario.orders].sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
  let receipt = 0;

  return orders.map(order => {
    while (receipt < arrivals.length && arrivals[receipt].eta <= order.due) {
      const delivery = arrivals[receipt++];
      stock.set(delivery.location, stock.get(delivery.location) + delivery.units);
    }
    const available = stock.get(order.location);
    const atRisk = available < order.units;
    if (!atRisk) stock.set(order.location, available - order.units);
    return { ...order, atRisk, available };
  });
}

export function timelineDays(scenario, board) {
  const days = new Set(board.map(order => order.due.slice(0, 10)));
  const start = Date.parse(scenario.start + 'T00:00Z');
  for (let offset = 0; offset < scenario.days; offset++) {
    days.add(new Date(start + offset * dayMs).toISOString().slice(0, 10));
  }
  return [...days].sort();
}

export function planScenario(scenario, state, priority = state.priority) {
  // This is a placeholder - the actual planning happens server-side
  // We return a mock structure for UI development
  const cancelled = state.cancelled;
  const dispatches = state.dispatches;
  const budget = scenario.budget;

  const board = computePickupBoard(scenario, cancelled, dispatches);
  const risks = board.filter(o => o.atRisk);
  const covered = board.filter(o => !o.atRisk);

  // Simple mock decision structure
  return {
    revision: state.revision,
    baseline: {
      coveredOrderIds: covered.map(o => o.id),
      missedOrderIds: risks.map(o => o.id),
      coveredCount: covered.length,
      totalOrders: board.length,
      firstFailure: risks[0] ? {
        orderId: risks[0].id,
        location: risks[0].location,
        due: risks[0].due,
        required: risks[0].units,
        available: risks[0].available,
        shortage: risks[0].units - risks[0].available,
      } : null,
      orders: board.map(o => ({ ...o, shortage: o.atRisk ? o.units - o.available : 0 })),
    },
    budgetFeasible: true,
    cheapest: {
      id: 'plan-cheapest',
      revision: state.revision,
      allocations: [],
      coveredOrderIds: covered.map(o => o.id),
      missedOrderIds: risks.map(o => o.id),
      coveredCount: covered.length,
      totalOrders: board.length,
      unitsOnTime: covered.reduce((sum, o) => sum + o.units, 0),
      spend: 0,
      totalSpend: 0,
      budgetRemaining: budget,
      orders: board,
    },
    protected: null,
    options: [
      {
        policy: 'cheapest',
        plan: {
          id: 'plan-cheapest',
          revision: state.revision,
          allocations: [],
          coveredOrderIds: covered.map(o => o.id),
          missedOrderIds: risks.map(o => o.id),
          coveredCount: covered.length,
          totalOrders: board.length,
          unitsOnTime: covered.reduce((sum, o) => sum + o.units, 0),
          spend: 0,
          totalSpend: 0,
          budgetRemaining: budget,
          orders: board,
        },
      },
    ],
    protection: priority ? {
      orderId: priority,
      covered: false,
      reason: 'Client-side planning not implemented',
    } : null,
    fullRescue: {
      feasible: false,
      reason: 'Client-side planning not implemented',
    },
  };
}