import { defineConfig } from '@playwright/test'

const baseURL = process.env.REPORT_URL || 'http://127.0.0.1:4178'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  reporter: 'list',
  workers: 2,
  use: { baseURL, reducedMotion: 'reduce', screenshot: 'only-on-failure' },
  projects: [
    {
      name: 'Chrome',
      use: { browserName: 'chromium', channel: 'chrome', viewport: { width: 1280, height: 860 } },
    },
    {
      name: 'WebKit phone',
      use: {
        browserName: 'webkit',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: process.env.REPORT_URL
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --port 4178 --strictPort',
        url: baseURL,
      },
})
