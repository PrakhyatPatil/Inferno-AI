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

const outlookComponents = [
  'src/workspaces/OutlookWorkspace.jsx',
  'src/components/SeriesSelector.jsx',
  'src/components/MethodSelector.jsx',
  'src/components/DailyTable.jsx',
];

for (const comp of outlookComponents) {
  test(`outlook component ${comp} exists`, () => {
    assert.doesNotThrow(() => readProjectFile(comp));
  });
}

test('SeriesSelector.jsx has warehouse and product selects', () => {
  const content = readProjectFile('src/components/SeriesSelector.jsx');
  assert.match(content, /export/);
  assert.match(content, /warehouse/);
  assert.match(content, /product/);
  assert.match(content, /select/);
});

test('MethodSelector.jsx has four method radio options', () => {
  const content = readProjectFile('src/components/MethodSelector.jsx');
  assert.match(content, /export/);
  assert.match(content, /Historical average/);
  assert.match(content, /Seasonal naive/);
  assert.match(content, /Local ridge regression/);
  assert.match(content, /Adaptive seasonal regression/);
  assert.match(content, /PlanCard/);
  assert.match(content, /selectedMethod/);
});

test('DailyTable.jsx uses Table with all columns', () => {
  const content = readProjectFile('src/components/DailyTable.jsx');
  assert.match(content, /export/);
  assert.match(content, /Table/);
  assert.match(content, /Date/);
  assert.match(content, /Opening/);
  assert.match(content, /Arriving/);
  assert.match(content, /Demand/);
  assert.match(content, /Served/);
  assert.match(content, /Missed/);
  assert.match(content, /Closing/);
});

test('OutlookWorkspace.jsx wires all components', () => {
  const content = readProjectFile('src/workspaces/OutlookWorkspace.jsx');
  assert.match(content, /export/);
  assert.match(content, /SeriesSelector/);
  assert.match(content, /MethodSelector/);
  assert.match(content, /DemandForecastChart/);
  assert.match(content, /InventoryProjectionChart/);
  assert.match(content, /DailyTable/);
  assert.match(content, /useDesk/);
});