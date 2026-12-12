import { defineConfig, devices } from '@playwright/test'
const remote = process.env.HYPEREAL_TEST_URL
const baseURL = remote || 'http://127.0.0.1:4187'
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45000,
  workers: 2,
  use: { baseURL, reducedMotion: 'reduce', trace: 'retain-on-failure' },
  webServer: remote
    ? undefined
    : {
        command: 'npm start',
        url: baseURL + '/api/museum',
        env: {
          PORT: '4187',
          HOST: '127.0.0.1',
          HYPEREAL_DATA: '.local/playwright',
          HYPEREAL_OFFLINE: '1',
          HYPEREAL_STORAGE: 'local',
          HYPEREAL_SCHEDULER: 'off',
        },
      },
  projects: [
    {
      name: 'desktop',
      use: {
        browserName: 'chromium',
        channel: 'chrome',
        viewport: { width: 1360, height: 850 },
        launchOptions: { args: ['--enable-unsafe-swiftshader'] },
      },
    },
    { name: 'phone', use: { ...devices['iPhone 13'], browserName: 'webkit', deviceScaleFactor: 1 } },
  ],
})
