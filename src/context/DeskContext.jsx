import React, { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import * as apiActions from '../api/actions.js';

// Action types
export const ActionTypes = {
  SET_STATE: 'SET_STATE',
  SET_WORKSPACE: 'SET_WORKSPACE',
  SET_SHOP: 'SET_SHOP',
  SET_CANCELLED: 'SET_CANCELLED',
  SET_BUDGET: 'SET_BUDGET',
  SET_PRIORITY: 'SET_PRIORITY',
  SET_QUOTE_ETA: 'SET_QUOTE_ETA',
  SET_DISPATCH_QUOTE: 'SET_DISPATCH_QUOTE',
  SET_DISPATCH_DESTINATION: 'SET_DISPATCH_DESTINATION',
  SET_DISPATCH_UNITS: 'SET_DISPATCH_UNITS',
  APPLY_INPUTS: 'APPLY_INPUTS',
  TOGGLE_SUPPLIER: 'TOGGLE_SUPPLIER',
  RECORD_DISPATCH: 'RECORD_DISPATCH',
  APPROVE_PLAN: 'APPROVE_PLAN',
  REJECT_PLAN: 'REJECT_PLAN',
  ADVANCE_TASK: 'ADVANCE_TASK',
  RESET_DEMO: 'RESET_DEMO',
  SET_BUSY: 'SET_BUSY',
  SET_FEEDBACK: 'SET_FEEDBACK',
  SET_DECISION: 'SET_DECISION',
  SET_DECISIONS: 'SET_DECISIONS',
  SET_TASKS: 'SET_TASKS',
  SET_DISPATCHES: 'SET_DISPATCHES',
  SET_REVISION: 'SET_REVISION',
  SET_DIRTY: 'SET_DIRTY',
  SET_DEMAND_METHOD: 'SET_DEMAND_METHOD',
  SET_SELECTED_WAREHOUSE: 'SET_SELECTED_WAREHOUSE',
  SET_SELECTED_PRODUCT: 'SET_SELECTED_PRODUCT',
};

// Initial state shape matching server
const initialState = {
  // Scenario data (from server)
  scenario: null,
  // Current UI state
  state: {
    revision: 0,
    cancelled: false,
    priority: '',
    dispatches: [],
    decisions: [],
    tasks: [],
    shop: null,
    policy: 'cheapest',
    busy: false,
    demandMethod: 'adaptive-seasonal',
    selectedWarehouse: '',
    selectedProduct: '',
  },
  // UI state
  workspace: 'purchasing',
  feedback: '',
  // Form dirty state
  dirty: {
    budget: false,
    priority: false,
    etas: {},
  },
  // Computed/derived
  board: [],
  decision: null,
  shops: [],
  warehouses: [],
  quotes: [],
  names: new Map(),
};

// Reducer
function deskReducer(state, action) {
  switch (action.type) {
    case ActionTypes.SET_STATE: {
      const { scenario, state: serverState } = action.payload;
      const shops = scenario.locations.filter(l => l.kind === 'shop');
      const warehouses = scenario.locations.filter(l => l.kind === 'warehouse');
      const names = new Map(scenario.locations.map(l => [l.id, l.name]));
      const name = id => names.get(id) ?? id;

      // Compute initial board
      const board = computePickupBoard(scenario, serverState.cancelled, serverState.dispatches);

      // Preserve dirty state if inputs haven't been applied
      const preservedDirty = state.dirty;

      return {
        ...state,
        scenario,
        state: { ...serverState, shop: shops[0]?.id, policy: 'cheapest', busy: false },
        shops,
        warehouses,
        quotes: scenario.quotes,
        names,
        name,
        board,
        decision: null,
        feedback: '',
        dirty: preservedDirty,
      };
    }

    case ActionTypes.SET_WORKSPACE: {
      return { ...state, workspace: action.payload };
    }

    case ActionTypes.SET_SHOP: {
      return { ...state, state: { ...state.state, shop: action.payload } };
    }

    case ActionTypes.SET_CANCELLED: {
      const newCancelled = !state.state.cancelled;
      const newBoard = computePickupBoard(state.scenario, newCancelled, state.state.dispatches);
      return {
        ...state,
        state: { ...state.state, cancelled: newCancelled },
        board: newBoard,
      };
    }

    case ActionTypes.SET_BUDGET: {
      return {
        ...state,
        dirty: { ...state.dirty, budget: true },
        state: { ...state.state, budget: action.payload },
      };
    }

    case ActionTypes.SET_PRIORITY: {
      return {
        ...state,
        dirty: { ...state.dirty, priority: true },
        state: { ...state.state, priority: action.payload },
      };
    }

    case ActionTypes.SET_QUOTE_ETA: {
      const { quoteId, eta } = action.payload;
      return {
        ...state,
        dirty: { ...state.dirty, etas: { ...state.dirty.etas, [quoteId]: true } },
        state: {
          ...state.state,
          scenario: {
            ...state.scenario,
            quotes: state.scenario.quotes.map(q =>
              q.id === quoteId ? { ...q, eta } : q
            ),
          },
        },
      };
    }

    case ActionTypes.SET_DISPATCH_QUOTE: {
      return {
        ...state,
        state: { ...state.state, dispatchQuote: action.payload },
      };
    }

    case ActionTypes.SET_DISPATCH_DESTINATION: {
      return {
        ...state,
        state: { ...state.state, dispatchDestination: action.payload },
      };
    }

    case ActionTypes.SET_DISPATCH_UNITS: {
      return {
        ...state,
        state: { ...state.state, dispatchUnits: action.payload },
      };
    }

    case ActionTypes.APPLY_INPUTS: {
      // Clear dirty state on successful apply
      return {
        ...state,
        dirty: { budget: false, priority: false, etas: {} },
        feedback: 'Inputs applied.',
      };
    }

    case ActionTypes.TOGGLE_SUPPLIER: {
      return state; // Handled by SET_CANCELLED via API
    }

    case ActionTypes.RECORD_DISPATCH: {
      return state; // Handled via API
    }

    case ActionTypes.APPROVE_PLAN: {
      return state; // Handled via API
    }

    case ActionTypes.REJECT_PLAN: {
      return state; // Handled via API
    }

    case ActionTypes.ADVANCE_TASK: {
      return state; // Handled via API
    }

    case ActionTypes.RESET_DEMO: {
      return state; // Handled via API
    }

    case ActionTypes.SET_BUSY: {
      return {
        ...state,
        state: { ...state.state, busy: action.payload },
      };
    }

    case ActionTypes.SET_FEEDBACK: {
      return { ...state, feedback: action.payload };
    }

    case ActionTypes.SET_DECISION: {
      return { ...state, decision: action.payload };
    }

    case ActionTypes.SET_DECISIONS: {
      return { ...state, state: { ...state.state, decisions: action.payload } };
    }

    case ActionTypes.SET_TASKS: {
      return { ...state, state: { ...state.state, tasks: action.payload } };
    }

    case ActionTypes.SET_DISPATCHES: {
      const newBoard = computePickupBoard(state.scenario, state.state.cancelled, action.payload);
      return {
        ...state,
        state: { ...state.state, dispatches: action.payload },
        board: newBoard,
      };
    }

    case ActionTypes.SET_REVISION: {
      return {
        ...state,
        state: { ...state.state, revision: action.payload },
      };
    }

    case ActionTypes.SET_DIRTY: {
      return {
        ...state,
        dirty: { ...state.dirty, ...action.payload },
      };
    }

    case ActionTypes.SET_DEMAND_METHOD: {
      return {
        ...state,
        state: { ...state.state, demandMethod: action.payload },
      };
    }

    case ActionTypes.SET_SELECTED_WAREHOUSE: {
      return {
        ...state,
        state: { ...state.state, selectedWarehouse: action.payload },
      };
    }

    case ActionTypes.SET_SELECTED_PRODUCT: {
      return {
        ...state,
        state: { ...state.state, selectedProduct: action.payload },
      };
    }

    default:
      return state;
  }
}

// Pickup board computation (mirrors operations.mjs)
function computePickupBoard(scenario, cancelled, dispatches = []) {
  if (!scenario) return [];

  const dayMs = 86_400_000;

  function deliveryCancelled(delivery) {
    if (!cancelled || delivery.supplier !== scenario.supplier || delivery.status !== 'scheduled') return false;
    const start = Date.parse(scenario.start + 'T00:00Z');
    const dispatch = Date.parse(delivery.dispatch.slice(0, 10) + 'T00:00Z');
    const daysSinceStart = (dispatch - start) / dayMs;
    return daysSinceStart >= 0 && daysSinceStart < scenario.days;
  }

  function timelineDays(board) {
    const days = new Set(board.map(order => order.due.slice(0, 10)));
    const start = Date.parse(scenario.start + 'T00:00Z');
    for (let offset = 0; offset < scenario.days; offset++) {
      days.add(new Date(start + offset * dayMs).toISOString().slice(0, 10));
    }
    return [...days].sort();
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

// Context
const DeskContext = createContext(null);

export function DeskProvider({ children }) {
  const [state, dispatch] = useReducer(deskReducer, initialState);

  // API helpers
  const apiBase = '';

  async function fetchState() {
    try {
      const response = await fetch(`${apiBase}/api/state`, { cache: 'no-store' });
      if (!response.ok) throw new Error('Failed to fetch state');
      const data = await response.json();
      dispatch({ type: ActionTypes.SET_STATE, payload: data });
      return data;
    } catch (error) {
      dispatch({ type: ActionTypes.SET_FEEDBACK, payload: 'Durable desk unavailable. Run python desk_server.py and open the loopback address.' });
      console.error(error);
      throw error;
    }
  }

  async function performAction(action, focusId) {
    if (state.state.busy) return false;

    dispatch({ type: ActionTypes.SET_BUSY, payload: true });
    dispatch({ type: ActionTypes.SET_FEEDBACK, payload: 'Saving simulated action…' });

    try {
      const response = await fetch(`${apiBase}/api/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision: state.state.revision, ...action }),
      });
      const reply = await response.json();

      if (!response.ok || !reply.ok) {
        if (reply.state && reply.state.revision !== state.state.revision) {
          // Conflict - accept server state but preserve dirty inputs
          const preservedDirty = state.dirty;
          dispatch({ type: ActionTypes.SET_STATE, payload: { scenario: state.scenario, state: reply.state } });
          dispatch({ type: ActionTypes.SET_DIRTY, payload: preservedDirty });
          dispatch({ type: ActionTypes.SET_FEEDBACK, payload: `${reply.error || 'Conflict'} Latest state loaded. Your pending changes preserved.` });
        } else {
          dispatch({ type: ActionTypes.SET_FEEDBACK, payload: reply.error || 'Save failed. Retry the action.' });
        }
        return false;
      }

      // Success - accept server state
      dispatch({ type: ActionTypes.SET_STATE, payload: { scenario: state.scenario, state: reply.state } });
      dispatch({ type: ActionTypes.SET_FEEDBACK, payload: reply.message });
      return true;
    } catch (error) {
      dispatch({ type: ActionTypes.SET_FEEDBACK, payload: 'Save response unavailable. Retry the same action or refresh to recover the latest state.' });
      return false;
    } finally {
      dispatch({ type: ActionTypes.SET_BUSY, payload: false });
    }
  }

  // Specific action creators using API layer
  const actions = {
    toggleSupplier: () => performAction({ type: 'toggle' }),

    applyInputs: (budget, priority, etas) => performAction({ type: 'inputs', budget, priority, etas }),

    recordDispatch: (quote, location, units) => performAction({ type: 'manual', quote, location, units }),

    approvePlan: (planId, policy) => performAction({ type: 'approve', planId, policy, revision: state.state.revision }),

    rejectPlan: (planId, policy) => performAction({ type: 'reject', planId, policy, revision: state.state.revision }),

    advanceTask: (taskId, next) => performAction({ type: 'task', taskId, next }),

    resetDemo: () => performAction({ type: 'reset' }),

    refresh: () => fetchState(),

    // Outlook actions
    setDemandMethod: (method) => dispatch({ type: ActionTypes.SET_DEMAND_METHOD, payload: method }),
    setSelectedWarehouse: (warehouse) => dispatch({ type: ActionTypes.SET_SELECTED_WAREHOUSE, payload: warehouse }),
    setSelectedProduct: (product) => dispatch({ type: ActionTypes.SET_SELECTED_PRODUCT, payload: product }),
  };

  // Initialize on mount
  useEffect(() => {
    fetchState();
  }, []);

  const value = {
    ...state,
    name: state.name,
    performAction: actions,
    dispatch,
  };

  return (
    <DeskContext.Provider value={value}>
      {children}
    </DeskContext.Provider>
  );
}

export function useDesk() {
  const context = useContext(DeskContext);
  if (!context) {
    throw new Error('useDesk must be used within a DeskProvider');
  }
  return context;
}

// Export action types for external use
export { ActionTypes as DeskActionTypes };