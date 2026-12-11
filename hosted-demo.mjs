import { applyAction, initialState } from './desk_state.mjs';

// Hosted demo only. Each browser tab has its own simulated ledger. This is
// deliberately not the authoritative server/SQLite release implementation.
export function createDemoTransport(storage, original, key = 'inferno-ai-hosted-v1') {
  const fresh = () => initialState(structuredClone(original));
  const read = () => {
    const raw = storage.getItem(key);
    if (!raw) return fresh();
    try {
      const saved = JSON.parse(raw);
      if (Number.isSafeInteger(saved.revision) && saved.scenario && Array.isArray(saved.dispatches) && Array.isArray(saved.decisions) && Array.isArray(saved.tasks)) return saved;
    } catch (_) { /* reset invalid JSON */ }
    return fresh();
  };
  const reply = (status, data) => new Response(JSON.stringify(data), {status, headers:{'Content-Type':'application/json'}});
  return async (url, options = {}) => {
    const path = new URL(url, 'https://demo.invalid/').pathname;
    if (path === '/api/state' && (!options.method || options.method === 'GET')) return reply(200, {ok:true,state:read()});
    if (path !== '/api/action' || options.method !== 'POST') return reply(404, {ok:false,error:'Unknown demo action.'});
    const current = read();
    try {
      const action = JSON.parse(options.body);
      const result = applyAction(current, action, original);
      storage.setItem(key, JSON.stringify(result.state));
      return reply(200, {ok:true,...result});
    } catch (error) {
      return reply(409, {ok:false,error:error.message,state:current});
    }
  };
}
let transport;
export async function demoFetch(url, options) {
  if (!transport) {
    const response = await fetch('./data/pickups.json', {cache:'no-store'});
    if (!response.ok) throw new Error('Demo fixture unavailable');
    transport = createDemoTransport(sessionStorage, await response.json());
  }
  return transport(url, options);
}
