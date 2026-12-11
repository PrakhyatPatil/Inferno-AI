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

test('transitions.js exists and exports configs', () => {
  const content = readProjectFile('src/motion/transitions.js');
  assert.match(content, /export/);
  assert.match(content, /workspace/);
  assert.match(content, /cardSelect/);
  assert.match(content, /panelExpand/);
  assert.match(content, /barGrow/);
  assert.match(content, /prefers-reduced-motion/);
  assert.match(content, /duration/);
  assert.match(content, /ease/);
});

test('WorkspaceView.jsx exists and uses AnimatePresence', () => {
  const content = readProjectFile('src/motion/WorkspaceView.jsx');
  assert.match(content, /export/);
  assert.match(content, /AnimatePresence/);
  assert.match(content, /motion\.div/);
  assert.match(content, /initial/);
  assert.match(content, /animate/);
  assert.match(content, /exit/);
  assert.match(content, /transition/);
});

test('PlanCard.jsx exists and has motion props', () => {
  const content = readProjectFile('src/motion/PlanCard.jsx');
  assert.match(content, /export/);
  assert.match(content, /motion\.(div|label)/);
  assert.match(content, /whileHover/);
  assert.match(content, /whileTap/);
  assert.match(content, /animate/);
  assert.match(content, /scale/);
  assert.match(content, /border/);
});

test('ReviewPanel.jsx exists and animates height/opacity', () => {
  const content = readProjectFile('src/motion/ReviewPanel.jsx');
  assert.match(content, /export/);
  assert.match(content, /motion\.div/);
  assert.match(content, /height/);
  assert.match(content, /opacity/);
  assert.match(content, /animate/);
});

test('BudgetBar.jsx exists and animates width', () => {
  const content = readProjectFile('src/motion/BudgetBar.jsx');
  assert.match(content, /export/);
  assert.match(content, /motion\.div/);
  assert.match(content, /width/);
  assert.match(content, /animate/);
});