import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'
// The engine's tests again, on the extension's SQLite. Left out: what writes backup files with Node, which tests/extension covers in a browser.
const FILES = ['holds rows for review, flags duplicates, commits, then undoes', 'keeps a copy of an older database before updating it', 'two at the same instant run once', 'two copies']
export default defineConfig({
  resolve: { alias: { 'better-sqlite3': resolve('extension/sqlite.ts') } },
  test: { include: ['tests/unit/**/*.test.ts'], testNamePattern: new RegExp(`^(?!.*(${FILES.join('|')})).*$`) }
})
