import { defineConfig } from '@playwright/test'
// Tests the built extension (npm run build:extension) in a Chrome of its own, with made-up records.
export default defineConfig({ testDir: 'tests/extension', workers: 3, timeout: 40_000, expect: { timeout: 6_000 }, reporter: 'line' })
