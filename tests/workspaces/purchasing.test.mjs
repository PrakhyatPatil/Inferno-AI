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

const purchasingComponents = [
  'src/workspaces/PurchasingWorkspace.jsx',
  'src/components/RiskSummary.jsx',
  'src/components/ManagerInputs.jsx',
  'src/components/PlanComparison.jsx',
  'src/components/OrderLedger.jsx',
  'src/components/LocalAssistant.jsx',
  'src/components/ReviewPanelContent.jsx',
  'src/components/ShortageTimeline.jsx',
];

for (const comp of purchasingComponents) {
  test(`purchasing component ${comp} exists`, () => {
    assert.doesNotThrow(() => readProjectFile(comp));
  });
}

test('RiskSummary.jsx shows first at-risk order details', () => {
  const content = readProjectFile('src/components/RiskSummary.jsx');
  assert.match(content, /export/);
  assert.match(content, /firstRisk\.id/);
  assert.match(content, /location/);
  assert.match(content, /due/);
  assert.match(content, /units/);
  assert.match(content, /available/);
  assert.match(content, /short/);
  assert.match(content, /cause/);
});

test('ManagerInputs.jsx has budget, priority, quote ETAs, Apply button', () => {
  const content = readProjectFile('src/components/ManagerInputs.jsx');
  assert.match(content, /export/);
  assert.match(content, /budget/);
  assert.match(content, /priority/);
  assert.match(content, /ETA/);
  assert.match(content, /Apply/);
  assert.match(content, /dirty/);
  assert.match(content, /feedback/);
});

test('PlanComparison.jsx uses PlanCard radio group', () => {
  const content = readProjectFile('src/components/PlanComparison.jsx');
  assert.match(content, /export/);
  assert.match(content, /PlanCard/);
  assert.match(content, /radio/);
  assert.match(content, /spend/);
  assert.match(content, /coveredCount/);
  assert.match(content, /unitsOnTime/);
  assert.match(content, /missedOrderIds/);
});

test('OrderLedger.jsx uses Table with correct columns', () => {
  const content = readProjectFile('src/components/OrderLedger.jsx');
  assert.match(content, /export/);
  assert.match(content, /Table/);
  assert.match(content, /headers/);
  assert.match(content, /Order/);
  assert.match(content, /Shop/);
  assert.match(content, /Deadline/);
  assert.match(content, /Units/);
  assert.match(content, /Available/);
  assert.match(content, /Projected outcome/);
  assert.match(content, /responsive/);
  assert.match(content, /order\.id/);
});

test('ShortageTimeline.jsx uses CSS grid with sticky shop column', () => {
  const content = readProjectFile('src/components/ShortageTimeline.jsx');
  assert.match(content, /export/);
  assert.match(content, /className="timeline"/);
  assert.match(content, /className="location"/);
  assert.match(content, /StatusBadge/);
  assert.match(content, /short/);
  assert.match(content, /data-day/);
  assert.match(content, /data-shop/);
});

test('LocalAssistant.jsx has three intent buttons', () => {
  const content = readProjectFile('src/components/LocalAssistant.jsx');
  assert.match(content, /export/);
  assert.match(content, /Why this pickup misses/);
  assert.match(content, /Extra budget for full recovery/);
  assert.match(content, /Effect of protecting an order/);
  assert.match(content, /evidence/);
});

test('ReviewPanelContent.jsx has plan detail and approve/reject/back', () => {
  const content = readProjectFile('src/components/ReviewPanelContent.jsx');
  assert.match(content, /export/);
  assert.match(content, /allocations/);
  assert.match(content, /spend/);
  assert.match(content, /Unresolved/);
  assert.match(content, /protected/);
  assert.match(content, /Approve/);
  assert.match(content, /Reject/);
  assert.match(content, /Back/);
  assert.match(content, /ReviewPanel/);
  assert.match(content, /chosen\.spend/);
});

test('PurchasingWorkspace.jsx wires all components', () => {
  const content = readProjectFile('src/workspaces/PurchasingWorkspace.jsx');
  assert.match(content, /export/);
  assert.match(content, /RiskSummary/);
  assert.match(content, /ManagerInputs/);
  assert.match(content, /PlanComparison/);
  assert.match(content, /OrderLedger/);
  assert.match(content, /LocalAssistant/);
  assert.match(content, /ReviewPanelContent/);
  assert.match(content, /ShortageTimeline/);
  assert.match(content, /useDesk/);
});