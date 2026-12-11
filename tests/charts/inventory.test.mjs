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

test('InventoryProjectionChart.jsx exists and has SVG elements', () => {
  const content = readProjectFile('src/charts/InventoryProjectionChart.jsx');
  assert.match(content, /export/);
  assert.match(content, /svg/);
  assert.match(content, /path/);
  assert.match(content, /stacked|area/);
  assert.match(content, /opening|arriving|demand|served|missed|closing/);
  assert.match(content, /risk.fill|shortage|highlight/);
});