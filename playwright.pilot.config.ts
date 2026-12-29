import { defineConfig } from '@playwright/test';
const target =
  process.env.PILOT_BROWSER ??
  (process.platform === 'win32' ? 'msedge' : 'chromium');
export default defineConfig({
  testDir: './tests/pilot-browser',
  outputDir: `./test-results/pilot-browser-${target}`,
  workers: 1,
  fullyParallel: false,
  timeout: 60000,
  reporter: [
    ['list'],
    ['json', { outputFile: `test-results/pilot-browser-${target}.json` }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:4175',
    browserName: target === 'firefox' ? 'firefox' : 'chromium',
    ...(target === 'firefox' ? {} : { channel: target }),
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions:
      target === 'firefox'
        ? {}
        : {
            args: [
              '--disable-gpu',
              '--renderer-process-limit=1',
              '--js-flags=--max-old-space-size=192',
            ],
          },
  },
  webServer: {
    command: 'node scripts/pilot-test-server.ts',
    url: 'http://127.0.0.1:4175',
    reuseExistingServer: false,
    timeout: 60000,
  },
});
