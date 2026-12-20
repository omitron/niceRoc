import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.pw.mjs',
  projects: ['chromium', 'webkit'].map((browserName) => ({ name: browserName, use: { browserName } })),
  use: { offline: true },
  reporter: 'list',
})
