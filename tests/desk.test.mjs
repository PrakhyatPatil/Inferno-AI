import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
  focus() {}
  addEventListener(type, listener) { this.listeners.set(type, listener); }
  fire(type) {
    const listener = this.listeners.get(type);
    assert.ok(listener, `expected ${type} handler on ${this.id || this.tag}`);
    listener({ preventDefault() {} });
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
  globalThis.fetch = async url => {
    assert.equal(url, './data/pickups.json');
    return { ok: true, json: async () => JSON.parse(readFileSync(new URL('../data/pickups.json', import.meta.url))) };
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
    get('supplier-toggle').fire('click');
    assert.match(view(), /3 \/ 6.*First shortage.*Rau shop.*PU-216.*26 Mar.*12:00.*6 units short/);
    switchTo('shop');
    assert.match(row('PU-216'), /8 2 Short 6/);
    chooseShop('vijay');
    assert.match(row('PU-219'), /8 0 Short 8/);
    switchTo('warehouse');
    assert.match(view(), /Up to 12 units/);
    get('destination').value = 'rau';
    get('destination').fire('change');
    get('dispatch-units').value = '6';
    get('workspace').find(element => element.tag === 'form').fire('submit');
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
    get('supplier-toggle').fire('click');
    assert.match(view(), /0 \/ 6.*All scheduled pickups are covered/);
    switchTo('warehouse');
    assert.match(view(), /TX-001/); // restoring supplier status is not full reset
  } finally {
    delete globalThis.document;
    globalThis.fetch = savedFetch;
  }
});
