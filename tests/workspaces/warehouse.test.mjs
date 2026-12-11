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

const warehouseComponents = [
  'src/workspaces/WarehouseWorkspace.jsx',
  'src/components/StockTable.jsx',
  'src/components/DispatchForm.jsx',
  'src/components/DispatchLog.jsx',
];

for (const comp of warehouseComponents) {
  test(`warehouse component ${comp} exists`, () => {
    assert.doesNotThrow(() => readProjectFile(comp));
  });
}

test('StockTable.jsx uses Table with correct columns', () => {
  const content = readProjectFile('src/components/StockTable.jsx');
  assert.match(content, /export/);
  assert.match(content, /Table/);
  assert.match(content, /Warehouse/);
  assert.match(content, /Opening/);
  assert.match(content, /Committed/);
  assert.match(content, /Available/);
  assert.match(content, /available/);
});

test('DispatchForm.jsx has route, destination, units, submit', () => {
  const content = readProjectFile('src/components/DispatchForm.jsx');
  assert.match(content, /export/);
  assert.match(content, /route/);
  assert.match(content, /destination/);
  assert.match(content, /units/);
  assert.match(content, /submit/);
  assert.match(content, /dispatchLimit/);
});

test('DispatchLog.jsx uses Table with all columns', () => {
  const content = readProjectFile('src/components/DispatchLog.jsx');
  assert.match(content, /export/);
  assert.match(content, /Table/);
  assert.match(content, /Receipt/);
  assert.match(content, /Source/);
  assert.match(content, /Receiving shop/);
  assert.match(content, /Estimated arrival/);
  assert.match(content, /Units/);
  assert.match(content, /Cost/);
  assert.match(content, /Status/);
});

test('WarehouseWorkspace.jsx wires all components', () => {
  const content = readProjectFile('src/workspaces/WarehouseWorkspace.jsx');
  assert.match(content, /export/);
  assert.match(content, /StockTable/);
  assert.match(content, /DispatchForm/);
  assert.match(content, /DispatchLog/);
  assert.match(content, /StockProjectionChart/);
  assert.match(content, /useDesk/);
});