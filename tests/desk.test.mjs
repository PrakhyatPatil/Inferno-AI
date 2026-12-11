import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initialState, applyAction } from '../desk_state.mjs';

// Minimal DOM/event double for the inherited desk. This tests its actual event
// handlers and rendered text, not browser layout, native input or CSS.
class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.listeners = new Map();
    this.classList = { toggle() {}, add() {} };
    this.value = '';
  }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  setAttribute() {}
  focus() {
    assert.notEqual(globalThis.document?.getElementById("workspace")?.inert, true, "focus cannot be restored inside an inert workspace");
    if (globalThis.document) globalThis.document.activeElement = this;
  }
  addEventListener(type, listener) { this.listeners.set(type, listener); }
  fire(type) {
    const listener = this.listeners.get(type);
    assert.ok(listener, `expected ${type} handler on ${this.id || this.tag}`);
    return listener({ preventDefault() {} });
  }
  get valueAsNumber() { return this.value === '' ? NaN : Number(this.value); }
  get textContent() { return this.children.map(child => child instanceof Element ? child.textContent : String(child)).join(' '); }
  set textContent(value) { this.children = [value]; }
  find(predicate) {
    if (predicate(this)) return this;
    for (const child of this.children) {
      if (child instanceof Element) {
        const match = child.find(predicate);
        if (match) return match;
      }
    }
  }
}

test('desk event flow: purchasing → shop staff → warehouse → both shops → restore', async () => {
  const ids = ['feedback', 'workspace', 'switch', 'scenario', 'product', 'date-range', 'context'];
  const root = new Element('root');
  for (const id of ids) root.append(Object.assign(new Element('div'), { id }));
  const get = id => root.find(element => element.id === id);
  const savedFetch = globalThis.fetch;
  globalThis.document = {
    createElement: tag => new Element(tag),
    querySelector: selector => get(selector.slice(1)),
    getElementById: get,
  };
  const original = JSON.parse(readFileSync(new URL('../data/pickups.json', import.meta.url)));
  let persisted = initialState(original);
  globalThis.fetch = async (url, options) => {
    if (url === './api/state') return { ok: true, json: async () => ({ ok: true, state: structuredClone(persisted) }) };
    assert.equal(url, './api/action');
    try {
      const reply = applyAction(persisted, JSON.parse(options.body), original);
      persisted = reply.state;
      return { ok: true, json: async () => structuredClone({ ok: true, ...reply }) };
    } catch (error) {
      return { ok: false, json: async () => ({ ok: false, error: error.message, state: structuredClone(persisted) }) };
    }
  };
  const view = () => get('workspace').textContent;
  const row = id => get('workspace').find(element => element.tag === 'tr' && element.children[0]?.textContent === id)?.textContent;
  const switchTo = value => { get('switch').value = value; get('switch').fire('change'); };
  const chooseShop = value => { get('shop-location').value = value; get('shop-location').fire('change'); };
  try {
    await import('../desk.mjs');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(get('switch').disabled, false);
    assert.match(view(), /0 \/ 6.*All scheduled pickups are covered/);
    await get('supplier-toggle').fire('click');
    assert.match(view(), /3 \/ 6.*First shortage.*Rau shop.*PU-216.*26 Mar.*12:00.*6 units short/);
    assert.equal(document.activeElement?.id, "supplier-toggle");
    const apply = () => get('workspace').find(element => element.className === 'manager-inputs').fire('submit');
    const edit = (id, value) => {
      get(id).value = value;
      get(id).fire('input');
    };
    edit('recovery-budget', '400');
    assert.equal(get('review-plan').disabled, true);
    assert.match(view(), /Showing last applied projection/);
    await apply();
    assert.equal(get('review-plan').disabled, false);
    assert.match(view(), /₹720 total.*₹320 more needed/);
    assert.match(view(), /Most pickups.*₹320.*5 \/ 6.*34 \/ 44.*PU-218/);
    assert.match(view(), /Protect PU-218.*₹400.*5 \/ 6.*36 \/ 44.*PU-219/);
    get('policy-protect').checked = true;
    get('policy-protect').fire('change');
    get('review-plan').fire('click');
    assert.equal(document.activeElement?.id, "review-heading");
    get("back-plan").fire("click");
    assert.equal(document.activeElement?.id, "review-plan");
    get("review-plan").fire("click");
    assert.match(view(), /Review selected plan.*₹400 new spend.*12 units.*4 units.*Unresolved: PU-219/);
    get('workspace').find(element => element.tag === 'button' && element.textContent === 'Extra budget for full recovery').fire('click');
    assert.match(view(), /Increase the budget by ₹320/);
    get('workspace').find(element => element.tag === 'button' && element.textContent === 'Effect of protecting an order').fire('click');
    assert.match(view(), /Protecting PU-218 keeps 5 of 6.*₹400.*PU-219/);
    get('workspace').find(element => element.tag === 'button' && element.textContent === 'Why this pickup misses').fire('click');
    assert.match(view(), /PU-219 at Vijay Nagar shop.*Shortfall: 8/);
    edit('recovery-budget', '');
    assert.equal(get('review-plan').disabled, true);
    assert.equal(get('review-heading'), undefined);
    await apply();
    assert.match(view(), /Cannot apply inputs.*nonnegative budget/);
    edit('recovery-budget', '0');
    await apply();
    assert.match(view(), /₹720 more needed/);
    edit('recovery-budget', '720');
    await apply();
    assert.match(view(), /₹720 total.*within budget/);
    assert.equal(get('policy-protect'), undefined);
    edit('protected-pickup', 'PU-216');
    edit('eta-Q-17', '2027-03-26T12:01');
    edit('eta-Q-22', '2027-03-26T12:01');
    await apply();
    assert.match(view(), /No feasible arrival by deadline/);
    edit('eta-Q-17', '2027-03-26T10:00');
    edit('eta-Q-22', '2027-03-26T10:00');
    edit('protected-pickup', '');
    edit('recovery-budget', '1200');
    await apply();
    switchTo('shop');
    assert.match(row('PU-216'), /8 2 Short 6/);
    chooseShop('vijay');
    assert.match(row('PU-219'), /8 0 Short 8/);
    switchTo('warehouse');
    assert.match(view(), /Up to 12 units/);
    get('destination').value = 'rau';
    get('destination').fire('change');
    get('dispatch-units').value = '6';
    await get('workspace').find(element => element.tag === 'form').fire('submit');
    assert.match(view(), /Indore warehouse 12 6 6/);
    assert.match(view(), /Up to 6 units/);
    assert.match(view(), /TX-001.*Rau shop.*26 Mar.*10:00.*6.*120/);
    assert.match(get('feedback').textContent, /TX-001 recorded.*6 units to Rau shop/);
    switchTo('shop');
    chooseShop('rau');
    assert.match(row('PU-216'), /8 8 Covered/);
    assert.match(row('PU-218'), /10 0 Short 10/);
    assert.match(view(), /TX-001.*6 units.*ETA 26 Mar.*10:00/);
    chooseShop('vijay');
    assert.match(row('PU-219'), /8 0 Short 8/);
    assert.match(view(), /No manual transfers to this shop/);
    switchTo('purchasing');
    assert.match(view(), /2 \/ 6.*PU-218/);
    await get('supplier-toggle').fire('click');
    assert.match(view(), /0 \/ 6.*All scheduled pickups are covered/);
    switchTo('warehouse');
    assert.match(view(), /TX-001/); // restoring supplier status is not full reset
    // Fresh session, real reducer behind the UI mock.
    persisted = initialState(original, persisted.revision + 1);
    // Refresh from API by importing a fresh desk module.
    await import('../desk.mjs?phase4');
    await new Promise(resolve => setImmediate(resolve));
    await get('supplier-toggle').fire('click');
    edit('recovery-budget', '400');
    await apply();
    get('policy-protect').checked = true;
    get('policy-protect').fire('change');
    get('review-plan').fire('click');
    assert.match(view(), /Protected order: PU-218.*5 simulated tasks/);
    get('back-plan').fire('click');
    assert.equal(get('approve-plan'), undefined);
    get('review-plan').fire('click');
    await get('reject-plan').fire('click');
    assert.equal(persisted.dispatches.length, 0);
    assert.equal(persisted.tasks.length, 0);
    assert.match(view(), /D-\d+.*rejected/);
    get('policy-protect').checked = true;
    get('policy-protect').fire('change');
    get('review-plan').fire('click');
    await get('approve-plan').fire('click');
    assert.equal(persisted.dispatches.length, 2);
    assert.equal(persisted.tasks.length, 5);
    switchTo('warehouse');
    assert.match(view(), /Transfer slip.*Q-17.*12 units.*Rau shop/);
    await get('workspace').find(element => element.tag === 'button' && element.textContent === 'Mark dispatched').fire('click');
    switchTo('purchasing');
    assert.match(view(), /Backup booking.*Q-22.*4 units.*Rau shop/);
    await get('workspace').find(element => element.tag === 'button' && element.textContent === 'Mark booked').fire('click');
    switchTo('shop');
    chooseShop('rau');
    assert.match(view(), /Expected receipt.*Q-17.*Expected receipt.*Q-22/);
    await get('workspace').find(element => element.tag === 'button' && element.textContent === 'Mark received' && !element.disabled).fire('click');
    assert.equal(persisted.dispatches.length, 2);
    chooseShop('vijay');
    assert.match(view(), /Call customer.*PU-219.*Revised pickup time pending confirmation/);
  } finally {
    delete globalThis.document;
    globalThis.fetch = savedFetch;
  }
});
