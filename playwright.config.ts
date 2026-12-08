import { defineConfig } from '@playwright/test';

const deployed = process.env.CHECKER_URL;
const local = 'http://127.0.0.1:4173';
const engine = process.env.CHECKER_ENGINE;
const browserName = engine === 'firefox' || engine === 'webkit' ? engine : 'chromium';
export default defineConfig({
  testDir: './e2e',
  use: { baseURL: deployed ?? local, browserName, channel: process.env.CHECKER_BROWSER },
  webServer: deployed
    ? undefined
    : { command: 'npm run preview -- --port 4173 --strictPort', url: local },
  workers: 2,
});
