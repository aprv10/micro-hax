import type * as React from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import '@fontsource-variable/inter'
import './styles.css'
import { App } from './App'
import { native } from './lib/auth'

const Router = native ? HashRouter : BrowserRouter
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}><Router><App /><Toaster position="bottom-right" style={{ '--normal-bg': 'var(--panel)', '--normal-text': 'var(--text)', '--normal-border': 'var(--line-strong)' } as React.CSSProperties} /></Router></QueryClientProvider>,
)

if (!native && import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/formation-sw.js').catch(() => {})
}
