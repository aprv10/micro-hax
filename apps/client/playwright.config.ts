import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { defineConfig } from '@playwright/test'

const root = resolve(import.meta.dirname, '../..')
const venv = process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python'
const pythonPath = resolve(root, venv)
const python = existsSync(pythonPath) ? '"' + pythonPath + '"' : 'python'
const dbPath = join(mkdtempSync(join(tmpdir(), 'formation-e2e-')), 'e2e.sqlite3')

export default defineConfig({
  testDir: './tests',
  use: { baseURL: 'http://127.0.0.1:5177', channel: process.env.FORMATION_BROWSER_CHANNEL || undefined },
  webServer: [
    {
      command: python + ' -m uvicorn backend.app.main:app --port 8002',
      cwd: root,
      env: { FORMATION_DEMO: '1', DATABASE_URL: '', FORMATION_DB_PATH: dbPath, GROQ_API_KEY: '' },
      url: 'http://127.0.0.1:8002/api/health',
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5177 --strictPort',
      env: {
        FORMATION_PROXY_TARGET: 'http://127.0.0.1:8002', VITE_PUBLIC_APP_URL: '',
        VITE_SUPABASE_URL: 'http://127.0.0.1:5177/__test_supabase',
        VITE_SUPABASE_KEY: 'test-publishable-key',
      },
      url: 'http://127.0.0.1:5177',
    },
  ],
})
