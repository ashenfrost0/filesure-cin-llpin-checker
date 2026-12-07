import { defineConfig } from '@playwright/test';

const deployed = process.env.CHECKER_URL;
const local = 'http://127.0.0.1:4173';
export default defineConfig({
  testDir: './e2e',
  use: { baseURL: deployed ?? local, channel: process.env.CHECKER_BROWSER },
  webServer: deployed
    ? undefined
    : { command: 'npm run preview -- --port 4173 --strictPort', url: local },
  workers: 2,
});
