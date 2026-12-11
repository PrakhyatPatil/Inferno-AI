import { defineConfig } from 'playwright/test';
export default defineConfig({
  testDir: './frontend/tests', fullyParallel: false, workers: 1, timeout: 45000,
  globalTeardown: './frontend/tests/stop-server.ts',
  use: { baseURL: 'http://127.0.0.1:8017', channel: 'msedge', headless: true, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: [
    { command: 'python frontend/serve_fixture.py', url: 'http://127.0.0.1:8018/api/state', reuseExistingServer: false },
    { command: 'npm run dev -- --port 8017', url: 'http://127.0.0.1:8017', env: { INFERNO_DESK_URL: 'http://127.0.0.1:8018' }, reuseExistingServer: false, timeout: 120000 },
  ],
});
