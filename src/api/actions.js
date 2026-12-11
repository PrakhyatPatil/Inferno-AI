// API action creators matching server contract
// All actions POST to /api/action with revision + action payload

const API_BASE = '';

function getHeaders() {
  return {
    'Content-Type': 'application/json',
  };
}

async function postAction(action, revision) {
  const response = await fetch(`${API_BASE}/api/action`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ revision, ...action }),
  });
  const reply = await response.json();
  return { response, reply };
}

// Toggle supplier cancellation
export async function toggleSupplier(revision) {
  return postAction({ type: 'toggle' }, revision);
}

// Apply recovery inputs (budget, priority, quote ETAs)
export async function applyInputs(revision, budget, priority, etas) {
  return postAction({ type: 'inputs', budget, priority, etas }, revision);
}

// Record manual dispatch
export async function recordDispatch(revision, quote, location, units) {
  return postAction({ type: 'manual', quote, location, units }, revision);
}

// Approve a recovery plan
export async function approvePlan(revision, planId, policy) {
  return postAction({ type: 'approve', planId, policy }, revision);
}

// Reject a recovery plan
export async function rejectPlan(revision, planId, policy) {
  return postAction({ type: 'reject', planId, policy }, revision);
}

// Advance a staff task
export async function advanceTask(revision, taskId, next) {
  return postAction({ type: 'task', taskId, next }, revision);
}

// Reset full demo
export async function resetDemo(revision) {
  return postAction({ type: 'reset' }, revision);
}

// Fetch current state
export async function fetchState() {
  const response = await fetch(`${API_BASE}/api/state`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Failed to fetch state');
  return response.json();
}