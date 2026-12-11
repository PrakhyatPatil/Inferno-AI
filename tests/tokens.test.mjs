import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const tokensPath = new URL('../src/styles/tokens.css', import.meta.url);

function parseCustomProperties(css) {
  const props = {};
  // Match :root { ... } block and extract custom properties
  const rootMatch = css.match(/:root\s*{([^}]+)}/);
  if (!rootMatch) return props;

  const rootContent = rootMatch[1];
  // Match --property: value; patterns
  const propRegex = /(--[\w-]+)\s*:\s*([^;]+);/g;
  let match;
  while ((match = propRegex.exec(rootContent)) !== null) {
    props[match[1].trim()] = match[2].trim();
  }
  return props;
}

test('tokens.css exists and loads', () => {
  // This will fail initially because file doesn't exist
  assert.doesNotThrow(() => readFileSync(tokensPath));
});

test('tokens.css exposes all required color custom properties', () => {
  const css = readFileSync(tokensPath, 'utf8');
  const props = parseCustomProperties(css);

  const requiredColors = [
    '--canvas', '--surface', '--ink', '--ink-muted', '--line',
    '--action', '--action-hover',
    '--risk-fill', '--risk-line', '--risk-text',
    '--ok-fill', '--ok-line', '--ok-text',
    '--pending-fill', '--pending-text',
    '--focus-ring'
  ];

  for (const prop of requiredColors) {
    assert.ok(props[prop], `Missing custom property: ${prop}`);
    assert.match(props[prop], /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, `${prop} should be a hex color, got: ${props[prop]}`);
  }
});

test('tokens.css exposes required typography and spacing custom properties', () => {
  const css = readFileSync(tokensPath, 'utf8');
  const props = parseCustomProperties(css);

  const requiredProps = [
    '--font-sans', '--font-mono',
    '--space-1', '--space-2', '--space-3', '--space-4', '--space-5', '--space-6',
    '--max-width', '--gutter', '--page-margin'
  ];

  for (const prop of requiredProps) {
    assert.ok(props[prop], `Missing custom property: ${prop}`);
  }
});

test('tokens.css color values match spec exactly', () => {
  const css = readFileSync(tokensPath, 'utf8');
  const props = parseCustomProperties(css);

  const expected = {
    '--canvas': '#eff3f1',
    '--surface': '#ffffff',
    '--ink': '#143638',
    '--ink-muted': '#48615f',
    '--line': '#cbd8d4',
    '--action': '#08635a',
    '--action-hover': '#064e47',
    '--risk-fill': '#fff3da',
    '--risk-line': '#a66300',
    '--risk-text': '#694100',
    '--ok-fill': '#e8f4ed',
    '--ok-line': '#1b6554',
    '--ok-text': '#175747',
    '--pending-fill': '#f0f5f3',
    '--pending-text': '#3a5550',
    '--focus-ring': '#136cc1',
  };

  for (const [prop, expectedValue] of Object.entries(expected)) {
    const actual = props[prop]?.toLowerCase();
    assert.equal(actual, expectedValue, `${prop}: expected ${expectedValue}, got ${actual}`);
  }
});

test('tokens.css spacing values match spec scale', () => {
  const css = readFileSync(tokensPath, 'utf8');
  const props = parseCustomProperties(css);

  const expected = {
    '--space-1': '4px',
    '--space-2': '8px',
    '--space-3': '16px',
    '--space-4': '24px',
    '--space-5': '32px',
    '--space-6': '48px',
    '--max-width': '1180px',
    '--gutter': '24px',
    '--page-margin': '16px',
  };

  for (const [prop, expectedValue] of Object.entries(expected)) {
    const actual = props[prop]?.toLowerCase();
    assert.equal(actual, expectedValue, `${prop}: expected ${expectedValue}, got ${actual}`);
  }
});

test('tokens.css font stack uses system-ui', () => {
  const css = readFileSync(tokensPath, 'utf8');
  const props = parseCustomProperties(css);

  const fontSans = props['--font-sans'];
  assert.ok(fontSans, '--font-sans should be defined');
  assert.match(fontSans, /system-ui/i, '--font-sans should reference system-ui');
  assert.match(fontSans, /"Segoe UI"/i, '--font-sans should include Segoe UI fallback');

  const fontMono = props['--font-mono'];
  assert.ok(fontMono, '--font-mono should be defined');
  // --font-mono should reference --font-sans (var(--font-sans)) per spec
  assert.match(fontMono, /var\(--font-sans\)/i, '--font-mono should reference --font-sans');
});