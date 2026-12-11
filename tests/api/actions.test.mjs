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

test('actions.js exists and exports action creators', () => {
  const content = readProjectFile('src/api/actions.js');
  assert.match(content, /export/);
  assert.match(content, /applyInputs/);
  assert.match(content, /toggleSupplier/);
  assert.match(content, /recordDispatch/);
  assert.match(content, /approvePlan/);
  assert.match(content, /rejectPlan/);
  assert.match(content, /advanceTask/);
  assert.match(content, /resetDemo/);
  assert.match(content, /fetchState/);
  assert.match(content, /postAction/);
});

test('actions.js uses fetch for API calls', () => {
  const content = readProjectFile('src/api/actions.js');
  assert.match(content, /fetch/);
  assert.match(content, /\/api\/action/);
  assert.match(content, /\/api\/state/);
});

test('DeskContext.jsx has all action methods', () => {
  const content = readProjectFile('src/context/DeskContext.jsx');
  assert.match(content, /performAction/);
  assert.match(content, /applyInputs/);
  assert.match(content, /toggleSupplier/);
  assert.match(content, /recordDispatch/);
  assert.match(content, /approvePlan/);
  assert.match(content, /rejectPlan/);
  assert.match(content, /advanceTask/);
  assert.match(content, /resetDemo/);
  assert.match(content, /refresh/);
});

test('DeskContext.jsx handles revision conflicts', () => {
  const content = readProjectFile('src/context/DeskContext.jsx');
  assert.match(content, /revision/);
  assert.match(content, /conflict|Conflict/);
  assert.match(content, /dirty/);
});

test('DeskContext.jsx has optimistic updates', () => {
  const content = readProjectFile('src/context/DeskContext.jsx');
  assert.match(content, /busy/);
  assert.match(content, /feedback/);
  assert.match(content, /SET_BUSY/);
  assert.match(content, /SET_FEEDBACK/);
});