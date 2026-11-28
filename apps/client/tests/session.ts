import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

// Signs the page in the way the hosted client restores a saved Supabase session.
// The test API accepts the signed test tokens it issues for its synthetic students.
export async function signInWithToken(page: Page, token: string) {
  const subject = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).sub as string
  const session = {
    access_token: token,
    refresh_token: 'test-refresh-token',
    token_type: 'bearer',
    expires_in: 315360000,
    expires_at: Math.floor(Date.now() / 1000) + 315360000,
    user: { id: 'demo:' + subject, aud: 'authenticated', email: subject + '@example.edu' },
  }
  const once = 'test-session-' + Math.random().toString(36).slice(2)
  await page.addInitScript(({ value, marker }) => {
    if (sessionStorage.getItem(marker)) return
    sessionStorage.setItem(marker, '1')
    localStorage.setItem('formation.hosted.session', JSON.stringify(value))
  }, { value: session, marker: once })
  await page.goto('/')
  await expect(page.locator('#main-content')).toBeVisible()
}

export async function signInAs(page: Page, name: string) {
  const accounts = await (await page.request.get('/api/demo/accounts')).json()
  const account = accounts.accounts.find((item: { name: string }) => item.name === name)
  expect(account, name + ' exists in the test data').toBeTruthy()
  const login = await page.request.post('/api/demo/login', { data: { account: account.id } })
  expect(login.ok()).toBe(true)
  await signInWithToken(page, (await login.json()).access_token)
}

export async function openWorkspaceMenu(page: Page) {
  await expect(page.locator('#main-content')).toBeVisible()
  const menu = page.getByRole('button', { name: 'Menu', exact: true })
  if (await menu.isVisible()) await menu.click()
}

export async function goToWorkspacePage(page: Page, name: string) {
  await openWorkspaceMenu(page)
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name, exact: true }).click()
}

export async function toggleWorkspaceTheme(page: Page) {
  await openWorkspaceMenu(page)
  await page.getByRole('button', { name: 'Toggle theme' }).click()
  const close = page.getByRole('button', { name: 'Close menu' })
  if (await close.isVisible()) await close.click()
}
