import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..', '..');

function readProjectFile(relativePath) {
  return readFileSync(join(projectRoot, relativePath), 'utf8');
}

const shopComponents = [
  'src/workspaces/ShopWorkspace.jsx',
  'src/components/ShopSelector.jsx',
  'src/components/PickupQueue.jsx',
  'src/components/IncomingTransfers.jsx',
  'src/components/StaffTasks.jsx',
];

for (const comp of shopComponents) {
  test(`shop component ${comp} exists`, () => {
    assert.doesNotThrow(() => readProjectFile(comp));
  });
}

test('ShopSelector.jsx has select with shop options', () => {
  const content = readProjectFile('src/components/ShopSelector.jsx');
  assert.match(content, /export/);
  assert.match(content, /select/);
  assert.match(content, /shop/);
  assert.match(content, /onChange/);
});

test('PickupQueue.jsx uses Table with correct columns', () => {
  const content = readProjectFile('src/components/PickupQueue.jsx');
  assert.match(content, /export/);
  assert.match(content, /Table/);
  assert.match(content, /Order/);
  assert.match(content, /Pickup deadline/);
  assert.match(content, /Units/);
  assert.match(content, /Available/);
  assert.match(content, /StatusBadge/);
});

test('IncomingTransfers.jsx uses ledger list', () => {
  const content = readProjectFile('src/components/IncomingTransfers.jsx');
  assert.match(content, /export/);
  assert.match(content, /ledger/);
  assert.match(content, /receipt\.id/);
  assert.match(content, /receipt\.source/);
  assert.match(content, /receipt\.units/);
  assert.match(content, /receipt\.eta/);
  assert.match(content, /receipt\.status/);
});

test('StaffTasks.jsx has task articles with action buttons', () => {
  const content = readProjectFile('src/components/StaffTasks.jsx');
  assert.match(content, /export/);
  assert.match(content, /article/);
  assert.match(content, /task/);
  assert.match(content, /button/);
  assert.match(content, /disabled/);
  assert.match(content, /receipt/);
});

test('ShopWorkspace.jsx wires all components', () => {
  const content = readProjectFile('src/workspaces/ShopWorkspace.jsx');
  assert.match(content, /export/);
  assert.match(content, /ShopSelector/);
  assert.match(content, /PickupQueue/);
  assert.match(content, /IncomingTransfers/);
  assert.match(content, /StaffTasks/);
  assert.match(content, /useDesk/);
});