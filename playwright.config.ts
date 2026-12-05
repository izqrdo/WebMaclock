import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:3100'
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  use: { baseURL, timezoneId: 'America/Puerto_Rico', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: process.env.PW_STATIC === '1'
      ? 'python3 -m http.server 3100 --bind 127.0.0.1 --directory out'
      : 'npm run dev -- --hostname 127.0.0.1 --port 3100',
    url: baseURL,
    reuseExistingServer: false,
  },
})
