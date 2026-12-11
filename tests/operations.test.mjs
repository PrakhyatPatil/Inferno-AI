import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  deliveryCancelled, pickupBoard, timelineDays, dispatchedUnits,
  dispatchSpend, dispatchLimit, recordDispatch,
} from '../operations.mjs';

const fixtureUrl = new URL('../data/pickups.json', import.meta.url);
const fixtureBytes = readFileSync(fixtureUrl);
const fixture = () => JSON.parse(fixtureBytes);
const missed = board => board.filter(order => order.atRisk).map(order => order.id);
const order = (id, units, due = '2027-03-26T12:00', location = 'rau') => ({ id, units, due, location });
const tiny = (stock = 0) => ({ ...fixture(), locations: [{ id: 'rau', stock }], orders: [], deliveries: [] });
const receipt = (id, dispatch, options = {}) => ({
  id, dispatch, eta: '2027-03-26T12:00', location: 'rau', units: 1,
  supplier: fixture().supplier, status: 'scheduled', ...options,
});

test('organizer fixture stays byte-for-byte intact', () => {
  assert.equal(createHash('sha256').update(readFileSync(fixtureUrl)).digest('hex'),
    'abad7791d1eb3b4430e3a823f3baadc3dc7837d8eb23337fabb91363a20edf91');
});

test('official normal supply covers every pickup; pause leaves three covered and first miss PU-216', () => {
  const s = fixture();
  const before = structuredClone(s);
  const normal = pickupBoard(s, false);
  assert.equal(normal.length, 6);
  assert.deepEqual(missed(normal), []);
  const paused = pickupBoard(s, true);
  assert.deepEqual(missed(paused), ['PU-216', 'PU-218', 'PU-219']);
  assert.deepEqual(paused.find(o => o.atRisk), {
    id: 'PU-216', location: 'rau', units: 8, due: '2027-03-26T12:00', atRisk: true, available: 2,
  });
  assert.deepEqual(missed(pickupBoard(s, false)), []);
  assert.deepEqual(s, before, 'projection does not mutate scenario');
});

test('seven-day pause is half-open and depends on dispatch, not ETA', () => {
  const s = fixture();
  for (const [id, date, options, expected] of [
    ['before', '2027-03-24T23:59', {}, false],
    ['start', '2027-03-25T00:00', {}, true],
    ['last', '2027-03-31T23:59', { eta: '2027-04-02T10:00' }, true],
    ['end', '2027-04-01T00:00', {}, false],
    ['after', '2027-04-02T09:00', {}, false],
    ['in-transit', '2027-03-25T08:00', { status: 'in transit' }, false],
    ['other-supplier', '2027-03-25T08:00', { supplier: 'Another supplier' }, false],
  ]) {
    const delivery = receipt(id, date, options);
    assert.equal(deliveryCancelled(delivery, s, true), expected, id);
    assert.equal(deliveryCancelled(delivery, s, false), false, `${id} without pause`);
  }
});

test('projection retains unaffected arrivals and counts receipt exactly at deadline', () => {
  const s = tiny();
  s.deliveries = [
    receipt('before', '2027-03-24T23:59'),
    receipt('transit', '2027-03-25T08:00', { status: 'in transit' }),
    receipt('other', '2027-03-25T08:00', { supplier: 'Other' }),
    receipt('cancelled', '2027-03-25T08:00', { units: 100 }),
    receipt('late', '2027-03-24T23:59', { units: 100, eta: '2027-03-26T12:01' }),
  ];
  s.orders = [order('A', 3)];
  const [result] = pickupBoard(s, true);
  assert.equal(result.available, 3);
  assert.equal(result.atRisk, false);
});

test('equal deadlines use order ID and a missed whole pickup leaves stock for the next one', () => {
  const s = tiny(5);
  s.orders = [order('C', 2), order('B', 6), order('A', 3), order('D', 1)];
  const result = pickupBoard(s, false);
  assert.deepEqual(result.map(o => [o.id, o.available, o.atRisk]), [
    ['A', 5, false], ['B', 2, true], ['C', 2, false], ['D', 0, true],
  ]);
});

test('calendar and deadline projection are independent of the laptop timezone', () => {
  const source = `import { readFileSync } from 'node:fs';
    import { pickupBoard, timelineDays } from ${JSON.stringify(new URL('../operations.mjs', import.meta.url).href)};
    const s = JSON.parse(readFileSync(new URL(${JSON.stringify(fixtureUrl.href)})));
    const board = pickupBoard(s, true);
    console.log(JSON.stringify({ board, days: timelineDays(s, board) }));`;
  const run = TZ => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', source], {
    env: { ...process.env, TZ }, encoding: 'utf8',
  }));
  const indore = run('Asia/Kolkata');
  assert.deepEqual(run('America/Los_Angeles'), indore);
  assert.deepEqual(run('Pacific/Auckland'), indore);
  assert.deepEqual(indore.days, ['2027-03-25', '2027-03-26', '2027-03-27', '2027-03-28', '2027-03-29', '2027-03-30', '2027-03-31']);
});

test('manual Q-17 six-unit Rau transfer rescues PU-216 only and consumes stock, quote and budget', () => {
  const s = fixture();
  const q = s.quotes.find(quote => quote.id === 'Q-17');
  const paused = pickupBoard(s, true);
  assert.equal(dispatchLimit(s, [], q), 12);
  const tx = recordDispatch(s, [], q, 'rau', 6);
  assert.deepEqual(tx, { id: 'TX-001', quote: 'Q-17', source: 'depot', location: 'rau', units: 6, eta: '2027-03-26T10:00', cost: 120 });
  const board = pickupBoard(s, true, [tx]);
  assert.deepEqual(missed(board), ['PU-218', 'PU-219']);
  assert.deepEqual(board.filter(o => o.location === 'rau').map(o => [o.id, o.available, o.atRisk]), [
    ['PU-214', 10, false], ['PU-216', 8, false], ['PU-218', 0, true],
  ]);
  assert.deepEqual(board.filter(o => o.location === 'vijay'), paused.filter(o => o.location === 'vijay'));
  assert.equal(s.locations.find(l => l.id === 'depot').stock - dispatchedUnits([tx], 'source', 'depot'), 6);
  assert.equal(q.capacity - dispatchedUnits([tx], 'quote', q.id), 6);
  assert.equal(s.budget - dispatchSpend([tx]), 1080);
  assert.equal(dispatchLimit(s, [tx], q), 6);
  assert.throws(() => recordDispatch(s, [tx], q, 'vijay', 7), /whole quantity from 1 to 6/);
  const second = recordDispatch(s, [tx], q, 'vijay', 6);
  assert.equal(dispatchLimit(s, [tx, second], q), 0);
  assert.equal(dispatchSpend([tx, second]), 240);
});

test('stock, quote capacity and budget independently constrain manual transfers', () => {
  const s = fixture();
  const q = s.quotes[0];
  assert.equal(dispatchLimit({ ...s, budget: 119 }, [], q), 5);
  assert.equal(dispatchLimit(s, [], { ...q, capacity: 3 }), 3);
  assert.equal(dispatchLimit(s, [], { ...q, capacity: 100 }), 12);
  assert.throws(() => recordDispatch(s, [], q, 'depot', 1), /destination/);
  for (const units of [0, -1, 0.5, 13, NaN]) assert.throws(() => recordDispatch(s, [], q, 'rau', units));
});
