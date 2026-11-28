import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const envDir = '../..'
  const env = loadEnv(mode, envDir, '')
  return {
    envDir,
    plugins: [react()],
    server: { proxy: { '/api': env.FORMATION_PROXY_TARGET || 'http://127.0.0.1:8000' } },
    preview: { proxy: { '/api': env.FORMATION_PROXY_TARGET || 'http://127.0.0.1:8000' } },
  }
})
