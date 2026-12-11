import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeRecovery } from '../recovery.mjs';
import { pickupBoard, recordDispatch } from '../operations.mjs';

const fixture = () => JSON.parse(readFileSync(new URL('../data/pickups.json', import.meta.url)));
const snapshot = (overrides = {}) => ({ ...fixture(), revision: 1, cancelled: true, ...overrides });
const allocation = p => p.allocations.map(a => [a.quote, a.destination, a.units, a.cost]);
const solve = overrides => computeRecovery(snapshot(overrides));
const freeze = obj => { if (obj && typeof obj === 'object') { Object.values(obj).forEach(freeze); Object.freeze(obj); } return obj; };

test('published budget boundaries and independent full-rescue cost', () => {
  for (const [budget, count, spend] of [[0,3,0],[119,3,0],[120,4,120],[319,4,120],[320,5,320],[719,5,320],[720,6,720]]) {
    const r = solve({ budget });
    assert.equal(r.cheapest.coveredCount, count, `budget ${budget}`);
    assert.equal(r.cheapest.spend, spend);
    assert.ok(r.cheapest.totalSpend <= budget);
    assert.equal(r.fullRescue.feasible, true);
    assert.equal(r.fullRescue.minimumAdditionalSpend, 720);
    assert.equal(r.fullRescue.plan.unitsAllocated, 24);
    assert.equal(r.fullRescue.plan.unitsOnTime, 44);
    assert.equal(r.fullRescue.extraBudgetNeeded, 720 - budget);
  }
});

test('₹400 alternatives expose different customer outcomes with exact handoff quantities', () => {
  const r = solve({ budget: 400, protectedOrderId: 'PU-218' });
  assert.deepEqual(r.baseline.firstFailure, { orderId: 'PU-216', location: 'rau', due: '2027-03-26T12:00', required: 8, available: 2, shortage: 6 });
  assert.equal(r.options.length, 2);
  assert.equal(r.cheapest.coveredCount, 5);
  assert.equal(r.cheapest.spend, 320);
  assert.equal(r.cheapest.unitsOnTime, 34);
  assert.deepEqual(r.cheapest.missedOrderIds, ['PU-218']);
  assert.deepEqual(allocation(r.cheapest), [['Q-17','rau',4,80],['Q-17','vijay',8,160],['Q-22','rau',2,80]]);
  assert.equal(r.cheapest.budgetRemaining, 80);
  assert.equal(r.protected.coveredCount, 5);
  assert.equal(r.protected.spend, 400);
  assert.equal(r.protected.unitsOnTime, 36);
  assert.deepEqual(r.protected.missedOrderIds, ['PU-219']);
  assert.deepEqual(allocation(r.protected), [['Q-17','rau',12,240],['Q-22','rau',4,160]]);
  assert.equal(r.protected.budgetRemaining, 0);
  assert.equal(r.protection.covered, true);
  for (const p of [r.cheapest,r.protected,r.fullRescue.plan]) {
    assert.equal(p.revision, 1);
    assert.ok(p.id.startsWith('plan-'));
    assert.deepEqual(p.coveredOrderIds, pickupBoard(fixture(), true, p.allocations).filter(o => !o.atRisk).map(o => o.id));
    assert.equal(p.spend, p.allocations.reduce((acc,a) => acc+a.cost,0));
    assert.ok(p.constraints.quoteLimits.every(q=>q.remainingAfter>=0));
    assert.ok(p.constraints.warehouses.every(w=>w.remainingAfter>=0));
  }
});

test('unaffordable protected order falls back to cheapest with cost explanation; equivalent choices deduplicate', () => {
  const r = solve({ budget:320, protectedOrderId:'PU-218' });
  assert.equal(r.protection.covered, false);
  assert.match(r.protection.reason, /budget/i);
  assert.equal(r.protected.id, r.cheapest.id);
  assert.equal(r.options.length, 1);
  // Protection alone may sacrifice coverage: calculate its minimum cost separately.
  assert.ok(r.protection.minimumAdditionalSpend > 320);
  assert.equal(r.protection.extraBudgetNeeded, r.protection.minimumAdditionalSpend - 320);
  const full = solve({ budget:720, protectedOrderId:'PU-218' });
  assert.equal(full.options.length, 1);
  assert.equal(full.protected.id, full.cheapest.id);
});

test('normal supply needs no new allocation or money', () => {
  const r = solve({ cancelled:false, budget:0, protectedOrderId:'PU-218' });
  assert.equal(r.cheapest.coveredCount, 6);
  assert.equal(r.cheapest.spend, 0);
  assert.deepEqual(r.cheapest.allocations, []);
  assert.equal(r.fullRescue.minimumAdditionalSpend, 0);
  assert.equal(r.options.length, 1);
});

function singlePickup(eta, costPerUnit = 20, capacity = 6) {
  const s = snapshot({ budget:120, protectedOrderId:'PU-216' });
  s.orders = s.orders.filter(o => o.id === 'PU-216');
  s.locations.find(l => l.id === 'rau').stock = 2;
  s.deliveries = [];
  s.quotes = [{ ...s.quotes[0], destinations:['rau'], eta, costPerUnit, capacity }];
  return s;
}

test('arrival exactly at midday works; one minute late is physically infeasible even without cap', () => {
  const equal = computeRecovery(singlePickup('2027-03-26T12:00'));
  assert.deepEqual(equal.cheapest.coveredOrderIds, ['PU-216']);
  assert.equal(equal.cheapest.spend, 120);
  const late = computeRecovery(singlePickup('2027-03-26T12:01'));
  assert.equal(late.cheapest.coveredCount, 0);
  assert.equal(late.fullRescue.feasible, false);
  assert.equal(late.fullRescue.minimumAdditionalSpend, null);
  assert.match(late.protection.reason, /No feasible arrival by deadline/);
  assert.deepEqual(late.cheapest.allocations, []);
});

test('no quotes, zero residual capacity, insufficient source stock and ineligible routes', () => {
  const none = solve({ quotes:[], budget:1200 });
  assert.equal(none.cheapest.coveredCount,3);
  assert.equal(none.fullRescue.feasible,false);
  assert.equal(none.fullRescue.bestPossible.coveredCount,3);
  const empty = computeRecovery(singlePickup('2027-03-26T12:00',20,0));
  assert.equal(empty.cheapest.coveredCount,0);
  assert.equal(empty.fullRescue.feasible,false);
  const s = singlePickup('2027-03-26T12:00');
  s.locations.find(l=>l.kind==='warehouse').stock=5;
  assert.equal(computeRecovery(s).fullRescue.feasible,false);
  s.quotes[0].eligible=false;
  assert.equal(computeRecovery(s).cheapest.allocations.length,0);
  const backup = fixture().quotes[1];
  const blocked = solve({ quotes:[{...backup,source:fixture().supplier}] });
  assert.equal(blocked.cheapest.coveredCount,3);
});

test('free quote with zero budget and fractional prices are accounted exactly without surplus', () => {
  const free = computeRecovery({ ...singlePickup('2027-03-26T12:00',0,12), budget:0 });
  assert.equal(free.cheapest.coveredCount,1);
  assert.equal(free.cheapest.unitsAllocated,6);
  assert.equal(free.cheapest.totalSpend,0);
  const paid = computeRecovery({ ...singlePickup('2027-03-26T12:00',0.15), budget:0.9 });
  assert.equal(paid.cheapest.coveredCount,1);
  assert.equal(paid.cheapest.spend,0.9);
  assert.equal(computeRecovery({ ...singlePickup('2027-03-26T12:00',0.15), budget:0.89 }).cheapest.coveredCount,0);
});

test('manual and reserved receipt identity counts once against arrivals, stock, quote and budget', () => {
  const s = snapshot({ budget:720 });
  const tx = recordDispatch(s,[],s.quotes[0],'rau',6);
  const receipt = {...tx,receiptId:'R-1'};
  const r = computeRecovery({...s,reservations:[{...receipt,id:'reservation-1'}],dispatches:[{...receipt,id:'dispatch-1'}]});
  assert.equal(r.baseline.coveredCount,4);
  assert.deepEqual(r.cheapest.constraints.receiptIds,['R-1']);
  assert.equal(r.cheapest.committedSpend,120);
  assert.equal(r.cheapest.coveredCount,6);
  assert.equal(r.cheapest.spend,600);
  assert.equal(r.cheapest.totalSpend,720);
  assert.equal(r.cheapest.unitsAllocated,18);
  assert.equal(r.cheapest.constraints.warehouses[0].remainingBefore,6);
  assert.equal(r.cheapest.constraints.quoteLimits.find(q=>q.id==='Q-17').remainingBefore,6);
  assert.equal(r.fullRescue.minimumAdditionalSpend,600);
  assert.throws(()=>computeRecovery({...s,reservations:[receipt],dispatches:[{...receipt,units:7}]}),/Conflicting records/);
  const tooLow=computeRecovery({...s,budget:100,dispatches:[tx]});
  assert.equal(tooLow.budgetFeasible,false);
  assert.equal(tooLow.cheapest,null);
  assert.deepEqual(tooLow.options,[]);
  assert.equal(tooLow.fullRescue.minimumTotalSpend,720);
});

test('backup purchases do not consume depot stock; all quotes share capacity across destinations', () => {
  const s = snapshot({budget:1200});
  s.locations.find(l=>l.kind==='warehouse').stock=0;
  const r=computeRecovery(s);
  assert.equal(r.cheapest.coveredCount,6);
  assert.equal(r.cheapest.spend,960);
  assert.deepEqual(allocation(r.cheapest),[['Q-22','rau',16,640],['Q-22','vijay',8,320]]);
  assert.equal(r.cheapest.constraints.warehouses[0].planned,0);
  assert.equal(r.cheapest.constraints.quoteLimits.find(q=>q.id==='Q-22').remainingAfter,0);
  s.quotes[1].capacity=23;
  assert.equal(computeRecovery(s).fullRescue.feasible,false);
});

test('changing quote price and ETA changes results; no hardcoded thresholds', () => {
  const s = snapshot({ budget:400 });
  s.quotes[1].costPerUnit=10;
  const r=computeRecovery(s);
  assert.equal(r.cheapest.coveredCount,6);
  assert.equal(r.cheapest.spend,240);
  assert.equal(r.fullRescue.minimumAdditionalSpend,240);
  s.quotes[1].eta='2027-03-28T10:00';
  const delayed=computeRecovery(s);
  assert.equal(delayed.cheapest.coveredCount,4);
  assert.equal(delayed.fullRescue.feasible,false);
});

test('pure and deterministic across reruns, permutation, and snapshot revisions', () => {
  const s=freeze(snapshot({budget:400,protectedOrderId:'PU-218'}));
  const r=computeRecovery(s);
  assert.deepEqual(computeRecovery(s),r);
  const permuted={...s,orders:[...s.orders].reverse(),locations:[...s.locations].reverse(),deliveries:[...s.deliveries].reverse(),quotes:[...s.quotes].reverse().map(q=>({...q,destinations:[...q.destinations].reverse()}))};
  assert.deepEqual(computeRecovery(permuted),r);
  assert.notEqual(computeRecovery({...s,revision:2}).cheapest.id,r.cheapest.id);
  assert.notEqual(computeRecovery({...s,budget:401}).cheapest.id,r.cheapest.id);
});

test('invalid quantities, monetary inputs, dates, duplicate orders and unknown protection are rejected', () => {
  for (const budget of [-1,NaN,Infinity,2.001,'400']) assert.throws(()=>solve({budget}),/budget/);
  assert.throws(()=>solve({revision:undefined}),/revision/);
  assert.throws(()=>solve({protectedOrderId:'nonexistent'}),/Unknown protected order/);
  const s=snapshot();
  s.quotes[0].capacity=0.5;
  assert.throws(()=>computeRecovery(s),/capacity/);
  s.quotes[0].capacity=12;
  s.quotes[0].eta='2027-02-30T10:00';
  assert.throws(()=>computeRecovery(s),/date\/time/);
  assert.throws(()=>solve({orders:[fixture().orders[0],fixture().orders[0]]}),/Duplicate order/);
});

test('protected priority can intentionally sacrifice pickup count when that is the only way', () => {
  const s=snapshot({budget:4,protectedOrderId:'C'});
  s.locations.find(l=>l.id==='rau').stock=0;
  s.deliveries=[];
  s.orders=[{id:'A',location:'rau',units:2,due:'2027-03-26T10:30'},
    {id:'B',location:'rau',units:2,due:'2027-03-26T11:00'},
    {id:'C',location:'rau',units:4,due:'2027-03-26T12:00'}];
  s.quotes=s.quotes.map((q,i)=>({...q,capacity:4,costPerUnit:1,destinations:['rau'],eta:i===0?'2027-03-26T10:00':'2027-03-26T12:00'}));
  const r=computeRecovery(s);
  assert.deepEqual(r.cheapest.coveredOrderIds,['A','B']);
  assert.deepEqual(r.protected.coveredOrderIds,['C']);
  assert.equal(r.protected.spend,4);
  assert.equal(r.options.length,2);
});

test('existing locked cost survives repricing and a fully used quote has no remaining capacity', () => {
  const s=snapshot({budget:1200});
  const tx=recordDispatch(s,[],s.quotes[0],'rau',12);
  s.quotes[0].costPerUnit=99;
  const r=computeRecovery({...s,dispatches:[tx]});
  assert.equal(r.cheapest.committedSpend,240);
  assert.equal(r.cheapest.constraints.quoteLimits[0].remainingBefore,0);
  assert.ok(r.cheapest.allocations.every(a=>a.quote==='Q-22'));
  // A reduced quote cannot undo an already dispatched receipt.
  s.quotes[0].capacity=8;
  const changed=computeRecovery({...s,dispatches:[tx]});
  assert.equal(changed.cheapest.constraints.quoteLimits[0].committedOverage,4);
  assert.equal(changed.cheapest.constraints.quoteLimits[0].planned,0);
  assert.equal(changed.baseline.coveredCount,r.baseline.coveredCount);
});
