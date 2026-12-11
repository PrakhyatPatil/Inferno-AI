import { pickupBoard } from './operations.mjs';

// Currency is calculated in integer paise. The browser-facing contract uses rupees.
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const byId = (a, b) => cmp(a.id, b.id);
const money = (value, name) => {
  const paise = Math.round(value * 100);
  if (typeof value !== 'number' || value < 0 || !Number.isSafeInteger(paise) || Math.abs(value * 100 - paise) > 1e-6) {
    throw new RangeError(`${name} must be a nonnegative amount with at most two decimal places`);
  }
  return paise;
};
const rupees = paise => paise / 100;
const integer = (n, name) => {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError(`${name} must be a nonnegative safe integer`);
  return n;
};
const add = (a, b) => integer(a + b, 'sum');
const sum = values => values.reduce(add, 0);
const nonempty = (value, name) => {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(`${name} is required`);
  return value;
};
function localTime(value, name, dateOnly = false) {
  const pattern = dateOnly ? /^\d{4}-\d{2}-\d{2}$/ : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
  if (typeof value !== 'string' || !pattern.test(value)) throw new TypeError(`${name} must be an Indore local ${dateOnly ? 'date' : 'date/time'}`);
  const instant = new Date(value + (dateOnly ? 'T00:00Z' : ':00Z'));
  if (!Number.isFinite(instant.getTime()) || instant.toISOString().slice(0, value.length) !== value) throw new RangeError(`${name} is not a valid local date/time`);
  return value;
}
function unique(items, name) {
  if (!Array.isArray(items)) throw new TypeError(`${name} must be an array`);
  const ids = new Set();
  for (const item of items) {
    nonempty(item.id, `${name} id`);
    if (ids.has(item.id)) throw new Error(`Duplicate ${name} id: ${item.id}`);
    ids.add(item.id);
  }
  return items;
}
const stable = value => Array.isArray(value) ? `[${value.map(stable).join(',')}]` : value && typeof value === 'object'
  ? `{${Object.keys(value).sort(cmp).filter(k => value[k] !== undefined).map(k => `${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`
  : JSON.stringify(value);
// Deterministic, browser-safe content identifier; not an authorization token.
function hash(value) {
  let h = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(stable(value))) h = BigInt.asUintN(64, (h ^ BigInt(byte)) * 0x100000001b3n);
  return h.toString(16).padStart(16, '0');
}

function prepare(snapshot) {
  const { revision, protectedOrderId = null, cancelled = true } = snapshot;
  if (!(typeof revision === 'string' && revision.trim()) && !(Number.isSafeInteger(revision) && revision >= 0)) throw new TypeError('A scenario revision is required');
  if (typeof cancelled !== 'boolean') throw new TypeError('cancelled must be boolean');
  localTime(snapshot.start, 'pause start', true);
  integer(snapshot.days, 'pause days');
  nonempty(snapshot.supplier, 'affected supplier');
  const budget = money(snapshot.budget, 'budget');
  const locations = unique(snapshot.locations, 'location').map(l => ({ ...l, stock: integer(l.stock, `stock at ${l.id}`) })).sort(byId);
  const shops = new Map(locations.filter(l => l.kind === 'shop').map(l => [l.id, l]));
  const warehouses = new Map(locations.filter(l => l.kind === 'warehouse').map(l => [l.id, l]));
  const orders = unique(snapshot.orders, 'order').map(o => {
    if (!shops.has(o.location)) throw new Error(`Unknown order shop: ${o.location}`);
    if (!integer(o.units, `units for ${o.id}`)) throw new RangeError('Pickup quantity must be positive');
    localTime(o.due, `deadline for ${o.id}`);
    return { ...o };
  }).sort((a, b) => cmp(a.due, b.due) || a.id.localeCompare(b.id));
  if (protectedOrderId !== null && !orders.some(o => o.id === protectedOrderId)) throw new Error(`Unknown protected order: ${protectedOrderId}`);
  const deliveries = unique(snapshot.deliveries, 'delivery').map(d => {
    if (!locations.some(l => l.id === d.location)) throw new Error(`Unknown delivery destination: ${d.location}`);
    integer(d.units, `units for ${d.id}`);
    localTime(d.dispatch, `dispatch for ${d.id}`);
    localTime(d.eta, `ETA for ${d.id}`);
    return { ...d };
  }).sort(byId);
  const quotes = unique(snapshot.quotes ?? [], 'quote').map(q => {
    nonempty(q.source, `source for ${q.id}`);
    integer(q.capacity, `capacity for ${q.id}`);
    localTime(q.eta, `ETA for ${q.id}`);
    const price = money(q.costPerUnit, `price for ${q.id}`);
    if (!Array.isArray(q.destinations) || q.destinations.some(d => !shops.has(d))) throw new Error(`Unknown destination on ${q.id}`);
    return { ...q, price, destinations: [...new Set(q.destinations)].sort(cmp) };
  }).sort(byId);
  const quoteMap = new Map(quotes.map(q => [q.id, q]));

  // Opening stock is the pre-receipt balance. A reservation, a dispatched line
  // and a received line with the same receipt identity represent ONE commitment.
  const priorMap = new Map();
  for (const line of [...(snapshot.reservations ?? []), ...(snapshot.dispatches ?? [])]) {
    const id = nonempty(line.receiptId ?? line.id, 'receipt identity');
    const quote = nonempty(line.quote, `quote for ${id}`);
    const source = nonempty(line.source ?? quoteMap.get(quote)?.source, `source for ${id}`);
    const location = nonempty(line.location ?? line.destination, `destination for ${id}`);
    if (!shops.has(location)) throw new Error(`Unknown receipt destination: ${location}`);
    const units = integer(line.units, `units for ${id}`);
    if (!units) throw new RangeError(`Receipt ${id} must contain units`);
    const eta = localTime(line.eta, `ETA for ${id}`);
    const cost = money(line.cost, `committed cost for ${id}`);
    const record = { id, quote, source, location, units, eta, cost: rupees(cost), paise: cost };
    if (priorMap.has(id) && stable(priorMap.get(id)) !== stable(record)) throw new Error(`Conflicting records for receipt ${id}`);
    if (deliveries.some(d => (d.receiptId ?? d.id) === id)) throw new Error(`Receipt ${id} is also a scheduled delivery`);
    priorMap.set(id, record);
  }
  const prior = [...priorMap.values()].sort(byId);
  const priorSpend = sum(prior.map(p => p.paise));
  const usedQuote = id => sum(prior.filter(p => p.quote === id).map(p => p.units));
  const usedSource = id => sum(prior.filter(p => p.source === id).map(p => p.units));
  const remainingStock = new Map([...warehouses].map(([id, l]) => [id, Math.max(0, l.stock - usedSource(id))]));
  const remainingQuote = new Map(quotes.map(q => [q.id, Math.max(0, q.capacity - usedQuote(q.id))]));
  const totalDemand = new Map([...shops.keys()].map(id => [id, sum(orders.filter(o => o.location === id).map(o => o.units))]));
  const slotList = [];
  const quoteEligibility = [];
  for (const q of quotes) {
    const depot = q.kind === 'warehouse transfer' && warehouses.has(q.source);
    const backup = q.kind === 'backup supplier' && !warehouses.has(q.source) && !(cancelled && q.source === snapshot.supplier);
    const eligible = q.eligible !== false && (depot || backup);
    const reason = !eligible ? 'Ineligible source or route' : remainingQuote.get(q.id) === 0 ? 'No remaining quote capacity' : depot && remainingStock.get(q.source) === 0 ? 'No remaining warehouse stock' : null;
    let timely = false;
    if (eligible) for (const location of q.destinations) {
      const demand = sum(orders.filter(o => o.location === location && o.due >= q.eta).map(o => o.units));
      if (demand) timely = true;
      if (!demand || reason) continue;
      slotList.push({ q, location, depot, demand });
    }
    quoteEligibility.push({ id: q.id, eligible, reason: reason ?? (timely ? null : 'No eligible pickup deadline at or after ETA') });
  }
  const scenario = { ...snapshot, locations, orders, deliveries, quotes };
  const baseline = pickupBoard(scenario, cancelled, prior);
  const identity = hash({ revision, cancelled, start: snapshot.start, days: snapshot.days, supplier: snapshot.supplier, budget, locations, orders, deliveries, quotes, prior });
  return { revision, protectedOrderId, cancelled, budget, scenario, warehouses, quotes, quoteMap, prior, priorSpend, usedQuote, usedSource, remainingStock, remainingQuote, totalDemand, slotList, quoteEligibility, baseline, identity };
}

function score(board, allocations, spend, vector) {
  const covered = board.filter(o => !o.atRisk);
  return { board, allocations, spend, vector, count: covered.length, covered: new Set(covered.map(o => o.id)), units: sum(allocations.map(a => a.units)) };
}
function prefer(a, b, protectedId = null) {
  if (!b) return true;
  if (protectedId && a.covered.has(protectedId) !== b.covered.has(protectedId)) return a.covered.has(protectedId);
  if (a.count !== b.count) return a.count > b.count;
  if (a.spend !== b.spend) return a.spend < b.spend;
  if (a.units !== b.units) return a.units < b.units; // zero-price excess is not useful
  for (let i = 0; i < a.vector.length; i++) if (a.vector[i] !== b.vector[i]) return a.vector[i] < b.vector[i];
  return false;
}

// Exact enumeration: at most four allocation dimensions for the organizer's
// two routes and two shops. All search bounds are derived from the snapshot.
function enumerate(ctx, cap, visit) {
  const quoteLeft = new Map(ctx.remainingQuote);
  const stockLeft = new Map(ctx.remainingStock);
  const demandLeft = new Map(ctx.totalDemand);
  const slots = ctx.slotList;
  const vector = Array(slots.length).fill(0);
  const allocations = [];
  function walk(i, spend) {
    if (i === slots.length) {
      const board = pickupBoard(ctx.scenario, ctx.cancelled, [...ctx.prior, ...allocations]);
      visit(score(board, allocations.map(a => ({ ...a })), spend, [...vector]));
      return;
    }
    const { q, location, depot, demand } = slots[i];
    const limit = Math.min(quoteLeft.get(q.id), depot ? stockLeft.get(q.source) : Infinity,
      demandLeft.get(location), demand, q.price ? Math.floor((cap - spend) / q.price) : Infinity);
    for (let n = 0; n <= limit; n++) {
      vector[i] = n;
      const cost = integer(n * q.price, 'allocation cost');
      if (n) {
        quoteLeft.set(q.id, quoteLeft.get(q.id) - n);
        if (depot) stockLeft.set(q.source, stockLeft.get(q.source) - n);
        demandLeft.set(location, demandLeft.get(location) - n);
        allocations.push({ quote: q.id, source: q.source, location, destination: location, units: n, eta: q.eta, cost: rupees(cost) });
      }
      walk(i + 1, add(spend, cost));
      if (n) {
        allocations.pop();
        quoteLeft.set(q.id, quoteLeft.get(q.id) + n);
        if (depot) stockLeft.set(q.source, stockLeft.get(q.source) + n);
        demandLeft.set(location, demandLeft.get(location) + n);
      }
    }
  }
  walk(0, 0);
}

function outcome(board) {
  const covered = board.filter(o => !o.atRisk);
  const missed = board.filter(o => o.atRisk);
  const first = missed[0];
  return {
    coveredOrderIds: covered.map(o => o.id), missedOrderIds: missed.map(o => o.id),
    coveredCount: covered.length, totalOrders: board.length, unitsOnTime: sum(covered.map(o => o.units)),
    firstFailure: first ? { orderId: first.id, location: first.location, due: first.due, required: first.units, available: first.available, shortage: first.units - first.available } : null,
    orders: board.map(o => ({ ...o, shortage: o.atRisk ? o.units - o.available : 0 })),
  };
}

// Independent accounting and projection verification before any plan is returned.
function result(ctx, candidate, cap) {
  if (!candidate) return null;
  const { allocations, spend } = candidate;
  const used = (field, id) => sum(allocations.filter(a => a[field] === id).map(a => a.units));
  for (const a of allocations) {
    const slot = ctx.slotList.find(s => s.q.id === a.quote && s.location === a.location);
    if (!slot || !a.units || !Number.isSafeInteger(a.units) || a.units > slot.demand || a.destination !== a.location || a.eta !== slot.q.eta || a.source !== slot.q.source || money(a.cost, 'allocation cost') !== a.units * slot.q.price) throw new Error('Invalid recovery allocation');
  }
  for (const [location, demand] of ctx.totalDemand) if (used('location', location) > demand) throw new Error('Recovery exceeds meaningful demand');
  if (sum(allocations.map(a => money(a.cost, 'allocation cost'))) !== spend || spend > cap) throw new Error('Recovery exceeds budget');
  const quoteLimits = ctx.quotes.map(q => {
    const planned = used('quote', q.id), remainingBefore = ctx.remainingQuote.get(q.id);
    if (planned > remainingBefore) throw new Error('Recovery exceeds shared quote capacity');
    const committed = ctx.usedQuote(q.id);
    return { ...ctx.quoteEligibility.find(e => e.id === q.id), capacity: q.capacity, committed, committedOverage: Math.max(0, committed - q.capacity), remainingBefore, planned, remainingAfter: remainingBefore - planned };
  });
  const warehouses = [...ctx.warehouses].map(([id, l]) => {
    const planned = used('source', id), remainingBefore = ctx.remainingStock.get(id);
    if (planned > remainingBefore) throw new Error('Recovery exceeds warehouse stock');
    const committed = ctx.usedSource(id);
    return { id, stock: l.stock, committed, committedOverage: Math.max(0, committed - l.stock), remainingBefore, planned, remainingAfter: remainingBefore - planned };
  });
  const board = pickupBoard(ctx.scenario, ctx.cancelled, [...ctx.prior, ...allocations]);
  if (stable(board) !== stable(candidate.board) || board.filter(o => !o.atRisk).length !== candidate.count) throw new Error('Recovery projection mismatch');
  const totalSpend = add(ctx.priorSpend, spend);
  return {
    id: `plan-${ctx.identity}-${hash(allocations)}`, revision: ctx.revision, allocations,
    ...outcome(board), unitsAllocated: candidate.units, spend: rupees(spend),
    committedSpend: rupees(ctx.priorSpend), totalSpend: rupees(totalSpend),
    budgetRemaining: rupees(Math.max(0, ctx.budget - totalSpend)),
    budgetShortfall: rupees(Math.max(0, totalSpend - ctx.budget)),
    constraints: { budget: rupees(ctx.budget), additionalBudgetCap: Number.isFinite(cap) ? rupees(cap) : null,
      cancelled: ctx.cancelled, affectedSupplier: ctx.scenario.supplier, receiptIds: ctx.prior.map(p => p.id), quoteLimits, warehouses,
      deadlineRule: 'Indore local time; arrival at deadline counts; whole pickups in deadline/ID order' },
  };
}

/** Pure, synchronous planning API. Does not mutate the scenario or reserve stock. */
export function computeRecovery(snapshot) {
  const ctx = prepare(snapshot);
  const cap = ctx.budget - ctx.priorSpend;
  let cheapest = null, protectedPlan = null, full = null, unlimitedBest = null, protectionCost = null;
  const id = ctx.protectedOrderId;
  if (cap >= 0) enumerate(ctx, cap, candidate => {
    if (prefer(candidate, cheapest)) cheapest = candidate;
    if (id && prefer(candidate, protectedPlan, id)) protectedPlan = candidate;
  });
  enumerate(ctx, Infinity, candidate => {
    if (prefer(candidate, unlimitedBest)) unlimitedBest = candidate;
    if (candidate.count === ctx.scenario.orders.length && prefer(candidate, full)) full = candidate;
    if (id && candidate.covered.has(id) && (protectionCost === null || candidate.spend < protectionCost)) protectionCost = candidate.spend;
  });
  const cheapestResult = result(ctx, cheapest, cap);
  const protectedResult = result(ctx, protectedPlan, cap);
  const fullResult = result(ctx, full, Infinity);
  const options = cheapestResult ? [{ policy: 'cheapest', plan: cheapestResult }] : [];
  if (protectedResult && stable(protectedResult.coveredOrderIds) !== stable(cheapestResult.coveredOrderIds)) options.push({ policy: 'protect', plan: protectedResult });
  const protectedCovered = id ? Boolean(protectedPlan?.covered.has(id)) : null;
  let protectionReason = null;
  if (id && !protectedCovered) {
    const order = ctx.scenario.orders.find(o => o.id === id);
    if (cap < 0) protectionReason = 'Existing commitments already exceed the budget.';
    else if (protectionCost !== null) protectionReason = 'Insufficient budget to protect this pickup.';
    else if (!ctx.quotes.some(q => ctx.quoteEligibility.find(e => e.id === q.id).eligible && q.destinations.includes(order.location) && q.eta <= order.due)) protectionReason = 'No feasible arrival by deadline.';
    else protectionReason = 'Available stock and shared quote capacity cannot protect this pickup by its deadline.';
  }
  return {
    revision: ctx.revision, baseline: outcome(ctx.baseline), budgetFeasible: cap >= 0,
    budgetReason: cap < 0 ? 'Existing commitments exceed the active budget; no new plan is feasible.' : null,
    cheapest: cheapestResult, protected: protectedResult, options,
    protection: id ? { orderId: id, covered: protectedCovered, reason: protectionReason,
      minimumAdditionalSpend: protectionCost === null ? null : rupees(protectionCost),
      extraBudgetNeeded: protectionCost === null ? null : rupees(Math.max(0, ctx.priorSpend + protectionCost - ctx.budget)) } : null,
    fullRescue: fullResult ? { feasible: true, plan: fullResult, minimumAdditionalSpend: fullResult.spend, minimumTotalSpend: fullResult.totalSpend, extraBudgetNeeded: fullResult.budgetShortfall, reason: null }
      : { feasible: false, plan: null, minimumAdditionalSpend: null, minimumTotalSpend: null, extraBudgetNeeded: null,
        reason: 'Even without a budget cap, available stock, route capacity and arrival deadlines cannot cover every pickup.', bestPossible: result(ctx, unlimitedBest, Infinity) },
  };
}
