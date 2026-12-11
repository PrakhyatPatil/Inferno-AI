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

const components = [
  'src/components/Toolbar.jsx',
  'src/components/ContextBar.jsx',
  'src/components/SimulationBanner.jsx',
  'src/components/Footer.jsx',
  'src/components/StatusBadge.jsx',
  'src/components/Table.jsx',
];

for (const comp of components) {
  test(`component ${comp} exists`, () => {
    assert.doesNotThrow(() => readProjectFile(comp));
  });
}

test('Toolbar.jsx contains brand and workspace switcher', () => {
  const content = readProjectFile('src/components/Toolbar.jsx');
  assert.match(content, /className="brand"/);
  assert.match(content, /Save the Orders/);
  assert.match(content, /workspace-switch/);
  assert.match(content, /Purchasing/);
  assert.match(content, /Shop staff/);
  assert.match(content, /Warehouse/);
});

test('ContextBar.jsx renders scenario, product, date range', () => {
  const content = readProjectFile('src/components/ContextBar.jsx');
  assert.match(content, /id="scenario"/);
  assert.match(content, /id="product"/);
  assert.match(content, /id="date-range"/);
  assert.match(content, /formatDateRange/);
});

test('SimulationBanner.jsx has correct simulation text', () => {
  const content = readProjectFile('src/components/SimulationBanner.jsx');
  assert.match(content, /Simulated scenario/);
  assert.match(content, /Organizer-provided data/);
  assert.match(content, /Warehouse demand/);
});

test('Footer.jsx has correct footer text', () => {
  const content = readProjectFile('src/components/Footer.jsx');
  assert.match(content, /Simulated USB-C pickup scenario/);
  assert.match(content, /Indore/);
  assert.match(content, /IST/);
  assert.match(content, /No real dispatches/);
});

test('StatusBadge.jsx has all variant configs', () => {
  const content = readProjectFile('src/components/StatusBadge.jsx');
  assert.match(content, /covered/);
  assert.match(content, /risk/);
  assert.match(content, /pending/);
  assert.match(content, /dispatched/);
  assert.match(content, /received/);
  assert.match(content, /status-covered/);
  assert.match(content, /status-risk/);
  assert.match(content, /status-pending/);
});

test('Table.jsx exports Table component with responsive behavior', () => {
  const content = readProjectFile('src/components/Table.jsx');
  assert.match(content, /export.*Table/);
  assert.match(content, /responsive-ledger/);
  assert.match(content, /data-label/);
  assert.match(content, /thead/);
  assert.match(content, /tbody/);
});

// Test CSS custom properties are used correctly in layout.css
test('layout.css uses design tokens for toolbar', () => {
  const content = readProjectFile('src/styles/layout.css');
  assert.match(content, /\.toolbar/);
  assert.match(content, /background: #173d41/);
  assert.match(content, /border-bottom: 3px solid #83b8ad/);
});

test('layout.css uses design tokens for status badges', () => {
  const content = readProjectFile('src/styles/layout.css');
  assert.match(content, /\.status-covered/);
  assert.match(content, /color: var\(--ok-text\)/);
  assert.match(content, /background: var\(--ok-fill\)/);
  assert.match(content, /\.status-risk/);
  assert.match(content, /color: var\(--risk-text\)/);
  assert.match(content, /background: var\(--risk-fill\)/);
});

test('layout.css has responsive breakpoints', () => {
  const content = readProjectFile('src/styles/layout.css');
  assert.match(content, /@media \(max-width: 760px\)/);
  assert.match(content, /@media \(max-width: 480px\)/);
});

test('layout.css uses spacing scale', () => {
  const content = readProjectFile('src/styles/layout.css');
  assert.match(content, /var\(--space-/);
});

test('layout.css uses color tokens', () => {
  const content = readProjectFile('src/styles/layout.css');
  assert.match(content, /var\(--ink\)/);
  assert.match(content, /var\(--action\)/);
  assert.match(content, /var\(--canvas\)/);
  assert.match(content, /var\(--line\)/);
});